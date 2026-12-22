export interface FoundationCase {
  id: string;
  code: string;
  expected?: unknown;
  expectedWarning?: boolean;
  expectedOutput?: string;
  expectedVisible?: boolean;
  expectedError?: { code: string; messageIncludes?: string };
  tolerance?: { absolute: number; relative: number };
}
export function compareResult(
  testCase: FoundationCase,
  result: {
    value: unknown;
    warnings: readonly unknown[];
    output: readonly { text: string }[];
    visible: boolean;
  },
  isNA: (value: unknown) => boolean,
): { actual: unknown; expected: unknown; output: string; mismatch: boolean };
