/**
 * Parses one character element the way R's character-to-double coercion reads it. Surrounding
 * white space is ignored; decimal, exponent, hexadecimal, Inf/Infinity and NaN spellings are
 * accepted. A blank or unparseable string is invalid, which callers report as NA with the
 * "NAs introduced by coercion" warning (blank strings become NA without that warning).
 */
export function parseRNumber(input: string): { readonly valid: boolean; readonly value: number } {
  const text = input.trim();
  if (text === "") return { valid: false, value: 0 };
  if (/^[+-]?0[xX][0-9a-fA-F]+$/u.test(text)) {
    const sign = text.startsWith("-") ? -1 : 1;
    const unsigned = text.startsWith("+") || text.startsWith("-") ? text.slice(1) : text;
    return { valid: true, value: sign * Number.parseInt(unsigned.slice(2), 16) };
  }
  if (!/^[+-]?(?:(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|Inf(?:inity)?|NaN)$/u.test(text)) {
    return { valid: false, value: 0 };
  }
  return { valid: true, value: Number(text.replace(/^([+-]?)Inf$/u, "$1Infinity")) };
}
