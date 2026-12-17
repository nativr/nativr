// R's printable form of a string in a UTF-8 session, as print() and encodeString() show it.

const NAMED_ESCAPES: ReadonlyMap<number, string> = new Map([
  [0x07, "\\a"],
  [0x08, "\\b"],
  [0x09, "\\t"],
  [0x0a, "\\n"],
  [0x0b, "\\v"],
  [0x0c, "\\f"],
  [0x0d, "\\r"],
  [0x5c, "\\\\"],
]);

/**
 * Escape backslashes, the quote character and non-printable characters. ASCII controls use
 * named or three-digit octal escapes; C1 controls and the Unicode line and paragraph separators
 * use \uXXXX. Other characters, including non-ASCII printable text, are kept.
 */
export function encodeRString(text: string, quote = ""): string {
  let output = "";
  for (const character of text) {
    const codePoint = character.codePointAt(0) ?? 0;
    const named = NAMED_ESCAPES.get(codePoint);
    if (named !== undefined) output += named;
    else if (quote !== "" && character === quote) output += `\\${quote}`;
    else if (codePoint < 0x20 || codePoint === 0x7f)
      output += `\\${codePoint.toString(8).padStart(3, "0")}`;
    else if (
      (codePoint >= 0x80 && codePoint < 0xa0) ||
      codePoint === 0x2028 ||
      codePoint === 0x2029
    )
      output += `\\u${codePoint.toString(16).padStart(4, "0")}`;
    else output += character;
  }
  return quote === "" ? output : `${quote}${output}${quote}`;
}

export type RJustify = "left" | "right" | "centre" | "none";

/** Pad an encoded string to a display width the way encodeString() and format() justify. */
export function justifyEncoded(
  text: string,
  textWidth: number,
  width: number,
  justify: RJustify,
): string {
  const padding = width - textWidth;
  if (padding <= 0 || justify === "none") return text;
  if (justify === "left") return text + " ".repeat(padding);
  if (justify === "right") return " ".repeat(padding) + text;
  const left = Math.floor(padding / 2);
  return " ".repeat(left) + text + " ".repeat(padding - left);
}
