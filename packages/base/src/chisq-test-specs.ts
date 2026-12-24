import {
  REvaluationError,
  RTypeMismatchError,
  characterVector,
  deparseAst,
  deparseSourceAst,
  doubleVector,
  integerVector,
  isFactor,
  isMissing,
  languageValueAst,
  listValue,
  logicalVector,
  subsetVector,
  vectorClasses,
  vectorDimensions,
  vectorNames,
  withAttribute,
  withClasses,
  withDimensions,
  withNames,
  withoutAttribute,
} from "@nativr/runtime";
import type { BuiltinInvocation, RValue } from "@nativr/runtime";

import { matchBuiltinArguments } from "./arguments.js";
import { sampleFixedMarginTable } from "./conditional-table.js";
import { nextRandom, randomState, withDeferredRandomSeedSync } from "./random.js";
import { regularizedGammaProbability } from "./student-t.js";

// chisq.test() ships as a preloaded chunk; runtime values reach it through these helpers.
const helpers = {
  REvaluationError,
  RTypeMismatchError,
  characterVector,
  deparseAst,
  deparseSourceAst,
  doubleVector,
  integerVector,
  isFactor,
  isMissing,
  languageValueAst,
  listValue,
  logicalVector,
  subsetVector,
  vectorClasses,
  vectorDimensions,
  vectorNames,
  withAttribute,
  withClasses,
  withDimensions,
  withNames,
  withoutAttribute,
  matchBuiltinArguments,
  sampleFixedMarginTable,
  nextRandom,
  randomState,
  withDeferredRandomSeedSync,
  regularizedGammaProbability,
};
export type ChiSquareTestHelpers = typeof helpers;
export const chiSquareTestAsset = import("./chisq-test.js").then(({ createChiSquareTest }) =>
  createChiSquareTest(helpers),
);

export async function builtinChiSquareTest(invocation: BuiltinInvocation): Promise<RValue> {
  return (await chiSquareTestAsset).builtinChiSquareTest(invocation);
}
