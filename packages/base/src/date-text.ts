import { isMissing, REvaluationError, RUnsupportedFeatureError } from "@nativr/runtime";
import type { OperatorContext, RCharacterVector } from "@nativr/runtime";

/** Seconds or days parsed from text, with a mask for elements that are missing. */
export interface ParsedTimes {
  readonly values: Float64Array;
  readonly missing: Uint8Array;
}

/** Times that also keep the seconds field of the text, which is NaN when the text has none. */
export interface ParsedDateTimes extends ParsedTimes {
  readonly seconds: Float64Array;
}

/** Seconds since the epoch, and the seconds field, which holds a fraction more exactly. */
type ParsedTime = readonly [time: number, second: number];

export const C_WEEKDAY_NAMES = Object.freeze([
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]);
export const C_WEEKDAY_ABBREVIATIONS = Object.freeze(
  C_WEEKDAY_NAMES.map((name) => name.slice(0, 3)),
);
export const C_MONTH_NAMES = Object.freeze([
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]);
export const C_MONTH_ABBREVIATIONS = Object.freeze(C_MONTH_NAMES.map((name) => name.slice(0, 3)));

/** The documented formats that as.Date() and as.POSIXlt() try on text without a given format. */
export const DATE_FORMATS = Object.freeze(["%Y-%m-%d", "%Y/%m/%d"]);
export const DATE_TIME_FORMATS = Object.freeze([
  "%Y-%m-%d %H:%M:%OS",
  "%Y/%m/%d %H:%M:%OS",
  "%Y-%m-%d %H:%M",
  "%Y/%m/%d %H:%M",
  "%Y-%m-%d",
  "%Y/%m/%d",
]);

const COMPOUND_TOKENS: Readonly<Record<string, string>> = {
  D: "%y/%m/%d",
  F: "%Y-%m-%d",
  R: "%H:%M",
  T: "%H:%M:%S",
  X: "%H:%M:%S",
  c: "%a %b %e %H:%M:%S %Y",
  r: "%I:%M:%S %p",
  x: "%y/%m/%d",
};

/** Numeric tokens: the field they set, its range, and how many digits they read at most. */
const NUMBER_TOKENS: Readonly<
  Record<string, readonly [field: string, least: number, most: number, digits: number]>
> = {
  C: ["C", 0, 99, 2],
  G: ["G", 0, 9999, 4],
  H: ["H", 0, 24, 2],
  I: ["I", 1, 12, 2],
  M: ["M", 0, 59, 2],
  S: ["S", 0, 60, 2],
  U: ["U", 0, 53, 2],
  V: ["V", 0, 53, 2],
  W: ["W", 0, 53, 2],
  Y: ["Y", 0, 9999, 4],
  d: ["d", 1, 31, 2],
  e: ["d", 1, 31, 2],
  g: ["g", 0, 99, 2],
  j: ["j", 1, 366, 3],
  k: ["H", 0, 24, 2],
  l: ["I", 1, 12, 2],
  m: ["m", 1, 12, 2],
  u: ["w", 1, 7, 1],
  w: ["w", 0, 6, 1],
  y: ["y", 0, 99, 2],
};
const FRACTIONAL_SECONDS = /\s*(\d+\.?\d*|\.\d+)/uy;
const EPOCH_SECONDS = /\s*(\d+)/uy;
const UTC_OFFSET = /\s*([+-])(\d{2})(\d{2})/uy;
const OTHER_TOKENS = new Set(["%", "A", "B", "OS", "a", "b", "h", "n", "p", "s", "t", "z"]);

/** Calendar parts that a format did not name. */
interface Today {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

const MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

/** Days since 1970-01-01 of a calendar date, or undefined when there is no such date. */
function calendarDay(year: number, month: number, day: number): number | undefined {
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const length = month === 2 ? (leap ? 29 : 28) : MONTH_LENGTHS[month - 1];
  if (length === undefined || day < 1 || day > length) return undefined;
  // Counting years from March puts the leap day at the end of one.
  const years = month > 2 ? year : year - 1;
  return (
    365 * years +
    Math.floor(years / 4) -
    Math.floor(years / 100) +
    Math.floor(years / 400) +
    Math.floor((153 * ((month + 9) % 12) + 2) / 5) +
    day -
    719_469
  );
}

function isSpace(text: string, position: number): boolean {
  const code = text.charCodeAt(position);
  return code === 32 || (code >= 9 && code <= 13) || (code >= 160 && /\s/u.test(text[position]!));
}

function skipSpace(text: string, position: number): number {
  while (isSpace(text, position)) position += 1;
  return position;
}

/** Split a strptime() format into literal characters, runs of space, and `%` tokens. */
function formatTokens(format: string): readonly string[] {
  const expanded = format.replace(
    /%%|%[EO]?([DFRTXcrx])/gu,
    (token, compound?: string) => COMPOUND_TOKENS[compound ?? ""] ?? token,
  );
  return (expanded.match(/%OS|%[EO]?.|\s+|[^]/gu) ?? []).map((part) => {
    if (part[0] !== "%" || part.length === 1) return part;
    const token = part === "%OS" ? "OS" : part.slice(-1);
    if (token === "Z")
      throw new REvaluationError("NRE2117", "use of %Z for input is not supported");
    if (NUMBER_TOKENS[token] === undefined && !OTHER_TOKENS.has(token))
      throw new RUnsupportedFeatureError(
        "NRU6121",
        `strptime() format token '%${token}' is not supported.`,
      );
    return token === "%" ? "%" : token === "n" || token === "t" ? " " : `%${token}`;
  });
}

/** Seconds since the epoch of text that starts with the given format, ignoring what follows. */
function parseTime(text: string, tokens: readonly string[], today: Today): ParsedTime | undefined {
  const fields: Record<string, number> = {};
  let position = 0;
  const read = (pattern: RegExp): RegExpExecArray | null => {
    pattern.lastIndex = position;
    const match = pattern.exec(text);
    if (match !== null) position = pattern.lastIndex;
    return match;
  };
  /** The index of the name at the current position; an abbreviation is the start of its name. */
  const readName = (names: readonly string[]): number => {
    const rest = text.slice(position, position + 9).toLowerCase();
    const index = names.findIndex((name) => rest.startsWith(name.slice(0, 3).toLowerCase()));
    const name = names[index];
    if (name !== undefined) position += rest.startsWith(name.toLowerCase()) ? name.length : 3;
    return index;
  };
  for (const token of tokens) {
    if (token[0] !== "%" || token.length === 1) {
      if (isSpace(token, 0)) position = skipSpace(text, position);
      else if (text.startsWith(token, position)) position += token.length;
      else return undefined;
      continue;
    }
    const name = token.slice(1);
    const number = NUMBER_TOKENS[name];
    if (number !== undefined) {
      const [field, least, most, digits] = number;
      const start = skipSpace(text, position);
      let value = 0;
      for (position = start; position < start + digits; position += 1) {
        const digit = text.charCodeAt(position) - 48;
        if (!(digit >= 0 && digit <= 9)) break;
        value = value * 10 + digit;
      }
      if (position === start || !(value >= least && value <= most)) return undefined;
      fields[field] = value;
      // The latest hour decides between the 12-hour and 24-hour clocks.
      if (field === "H" && fields.I !== undefined) delete fields.I;
      if (field === "I" && fields.H !== undefined) delete fields.H;
    } else if (name === "OS") {
      const value = Number(read(FRACTIONAL_SECONDS)?.[1]);
      if (!(value < 61)) return undefined;
      fields.S = value;
    } else if (name === "s") {
      const value = read(EPOCH_SECONDS);
      if (value === null) return undefined;
      fields.s = Number(value[1]);
    } else if (name === "z") {
      const offset = read(UTC_OFFSET);
      const minutes = Number(offset?.[2]) * 60 + Number(offset?.[3]);
      if (!(minutes <= 840 && Number(offset?.[3]) < 60)) return undefined;
      fields.z = (offset?.[1] === "-" ? -60 : 60) * minutes;
    } else if (name === "p") {
      const half = read(/[AP]M/iuy)?.[0].toUpperCase();
      if (half === undefined) return undefined;
      fields.p = half === "PM" ? 12 : 0;
    } else {
      const weekday = name === "a" || name === "A";
      const index = readName(weekday ? C_WEEKDAY_NAMES : C_MONTH_NAMES);
      if (index < 0) return undefined;
      if (weekday) fields.w = index;
      else fields.m = index + 1;
    }
  }
  if (fields.s !== undefined) return [fields.s, Number.NaN];
  const time = fieldSeconds(fields, today);
  return time === undefined ? undefined : [time, fields.S ?? 0];
}

/**
 * Seconds of the date and time in the fields. Parts of the date that they leave out come from
 * today, except that a month without a day names no date.
 */
function fieldSeconds(fields: Readonly<Record<string, number>>, today: Today): number | undefined {
  const { C: century, y: short, H, I, M: minute = 0, S: second = 0, w: weekday } = fields;
  let year = fields.Y ?? today.year;
  if (century !== undefined) year = century * 100 + (short ?? 0);
  else if (short !== undefined) year = short + (short < 69 ? 2000 : 1900);
  let { m: month, d: day } = fields;
  if (month === undefined || day === undefined) {
    let yearDay = fields.j;
    const week = fields.U ?? fields.W;
    if (yearDay === undefined && week !== undefined && weekday !== undefined) {
      // Weeks count from the first Sunday (%U) or the first Monday (%W) of the year.
      const start = fields.U === undefined ? 1 : 0;
      const first = ((calendarDay(year, 1, 1) ?? 0) + 4) % 7;
      yearDay = ((7 + start - first) % 7) + (week - 1) * 7 + (weekday % 7) - start + 1;
    }
    if (yearDay !== undefined) {
      const date = new Date(0);
      date.setUTCFullYear(year, 0, yearDay);
      if (date.getUTCFullYear() !== year) return undefined;
      month ??= date.getUTCMonth() + 1;
      day ??= date.getUTCDate();
    } else if (month !== undefined) return undefined;
  }
  const days = calendarDay(year, month ?? today.month, day ?? today.day);
  const hour = H ?? (I === undefined ? 0 : (I % 12) + (fields.p ?? 0));
  // The last instant of a day can be written 24:00:00.
  if (days === undefined || (hour === 24 && (minute > 0 || second > 0))) return undefined;
  return days * 86_400 + hour * 3_600 + minute * 60 + second - (fields.z ?? 0);
}

type TimeParser = (text: string) => ParsedTime | undefined;

/** One parser per format. A missing format fits nothing. */
function timeParsers(formats: readonly (string | undefined)[]): readonly TimeParser[] {
  const now = new Date();
  const today = {
    year: now.getUTCFullYear(),
    month: now.getUTCMonth() + 1,
    day: now.getUTCDate(),
  };
  return formats.map((format) => {
    const tokens = format === undefined ? undefined : formatTokens(format);
    return (text) => tokens && parseTime(text, tokens, today);
  });
}

/** Read each element with its parser, or give up at the first that does not fit when `all` is set. */
function readTimes(
  input: RCharacterVector,
  parsers: readonly TimeParser[],
  length: number,
  context: OperatorContext,
  all = false,
): ParsedDateTimes | undefined {
  const values = new Float64Array(length);
  const seconds = new Float64Array(length);
  const missing = new Uint8Array(length);
  for (let index = 0; index < length; index += 1) {
    context.checkpoint();
    const at = index % input.length;
    const absent = isMissing(input, at);
    const time = absent ? undefined : parsers[index % parsers.length]?.(input.values[at]!);
    if (time !== undefined) [values[index], seconds[index]] = time;
    else if (all && !absent) return undefined;
    else missing[index] = 1;
  }
  return { values, seconds, missing };
}

/**
 * Seconds of date-times in the given formats. Text and formats recycle to the longer of the two
 * unless there is no text, and an element that does not fit is missing.
 */
export function parseTimesAs(
  input: RCharacterVector,
  formats: readonly (string | undefined)[],
  context: OperatorContext,
): ParsedDateTimes {
  const parsers = timeParsers(formats);
  const length = input.length === 0 ? 0 : Math.max(input.length, formats.length);
  context.allocate(length);
  return readTimes(input, parsers, length, context)!;
}

/**
 * Seconds of date-times in the first given format that fits: every element, or for dates only the
 * first one that is not empty. The result is undefined when no format fits.
 */
export function parseTimes(
  input: RCharacterVector,
  formats: readonly (string | undefined)[],
  context: OperatorContext,
  dates = false,
): ParsedDateTimes | undefined {
  const tested = input.values.findIndex(
    (text, index) => !isMissing(input, index) && !(dates && text === ""),
  );
  if (tested < 0) return parseTimesAs(input, [undefined], context);
  const parsers = timeParsers(formats);
  context.allocate(input.length);
  for (const [position, parser] of parsers.entries()) {
    // Trying the documented formats on one element is part of the call.
    if (position >= DATE_TIME_FORMATS.length) context.checkpoint();
    if (parser(input.values[tested]!) === undefined) continue;
    // A format that fits every element has read them all by then.
    const times = readTimes(input, [parser], input.length, context, !dates);
    if (times !== undefined) return times;
  }
  return undefined;
}

/** Days since the epoch of the days that the given date-times fall on. */
export function timesToDays({ values, missing }: ParsedTimes): ParsedTimes {
  return { values: values.map((seconds) => Math.floor(seconds / 86_400)), missing };
}

export function ambiguousTime(): REvaluationError {
  return new REvaluationError(
    "NRE2117",
    "character string is not in a standard unambiguous format",
  );
}
