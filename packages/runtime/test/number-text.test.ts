import { expect, it } from "vitest";
import { doubleToCharacter } from "../src/number-text.js";

// Fifteen significant digits, with ties at the sixteenth rounded to even as GNU R does.
it.each([
  [1 / 7, "0.142857142857143"],
  [0.1 + 0.2, "0.3"],
  [2 / 3e6, "6.66666666666667e-07"],
  [0.00012, "0.00012"],
  [0.00001234, "1.234e-05"],
  [100_000.5, "100000.5"],
  [-1234.5, "-1234.5"],
  [100_000, "1e+05"],
  [123_456, "123456"],
  [10 - 2 ** -49, "10"],
  [562_949_953_421_312.5, "562949953421312"],
  [562_949_953_421_313.5, "562949953421314"],
  [2 ** 70, "1.18059162071741e+21"],
  [2 ** 60, "1152921504606846976"],
  [5e-324, "4.94065645841247e-324"],
])("gives %d the text %s", (value, text) => {
  expect(doubleToCharacter(value)).toBe(text);
});

it("keeps every digit of long whole numbers in fixed notation", () => {
  expect(doubleToCharacter(2 ** 60, 30)).toBe("1152921504606846976");
  expect(doubleToCharacter(1e-7, 30)).toBe("0.0000001");
  expect(doubleToCharacter(100, -3)).toBe("1e+02");
});
