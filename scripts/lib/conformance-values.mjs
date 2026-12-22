export function compareResult(testCase, result, isNA) {
  const actual = canonical(result.value, isNA);
  const expected = canonical(testCase.expected, isNA);
  const warningMatches =
    testCase.expectedWarning === undefined ||
    testCase.expectedWarning === result.warnings.length > 0;
  const output = result.output.map((event) => event.text).join("");
  const outputMatches = testCase.expectedOutput === undefined || testCase.expectedOutput === output;
  const visibilityMatches =
    testCase.expectedVisible === undefined || testCase.expectedVisible === result.visible;
  const mismatch =
    !deepEqual(actual, expected, testCase.tolerance) ||
    !warningMatches ||
    !outputMatches ||
    !visibilityMatches;
  return { actual, expected, output, mismatch };
}

function canonical(value, markerTest) {
  if (markerTest(value) || value?.__nativr__ === "NA") return "NA";
  if (typeof value === "number" && Number.isNaN(value)) return "NaN";
  if (Array.isArray(value)) return value.map((item) => canonical(item, markerTest));
  return value;
}

function deepEqual(left, right, tolerance = { absolute: 0, relative: 0 }) {
  if (typeof left === "number" && typeof right === "number") {
    if (Object.is(left, right)) return true;
    if (!Number.isFinite(left) || !Number.isFinite(right)) return false;
    return (
      Math.abs(left - right) <=
      tolerance.absolute + tolerance.relative * Math.max(Math.abs(left), Math.abs(right))
    );
  }
  if (Array.isArray(left) && Array.isArray(right)) {
    return (
      left.length === right.length &&
      left.every((value, index) => deepEqual(value, right[index], tolerance))
    );
  }
  return JSON.stringify(left) === JSON.stringify(right);
}
