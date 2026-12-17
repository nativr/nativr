import type { BuiltinDefinition, BuiltinInvocation, RValue } from "@nativr/runtime";

import {
  REvaluationError,
  RTypeMismatchError,
  RUnsupportedFeatureError,
  R_NULL,
  characterVector,
  createForcedPromise,
  doubleVector,
  isMissing,
  listValue,
  logicalVector,
  lookupBinding,
  vectorDimensions,
  vectorNames,
  withAttribute,
  withClasses,
  withDimensions,
  withNames,
} from "@nativr/runtime";
import { matchBuiltinArguments } from "./arguments.js";
import { BOX_OPTIMIZATION_BACKEND_STATE_KEY } from "./box-optimization.js";
import { symmetricEigenDecomposition } from "./eigen.js";
import { regularizedGammaProbability } from "./student-t.js";

export interface FactorAnalysisBuiltinSpec {
  readonly name: "factanal" | "loadings" | "varimax";
  readonly parameters: readonly string[];
  readonly compatibility: "numeric";
  readonly implementation: (invocation: BuiltinInvocation) => Promise<RValue>;
  readonly formals: NonNullable<BuiltinDefinition["formals"]>;
}

const SPAN = Object.freeze({
  start: Object.freeze({ offset: 0, line: 1, column: 1 }),
  end: Object.freeze({ offset: 0, line: 1, column: 1 }),
});
const missingFormal = (name: string) => ({ name, span: SPAN });
const nullFormal = (name: string) => ({
  name,
  defaultValue: { kind: "NullLiteral" as const, span: SPAN },
  span: SPAN,
});
const stringFormal = (name: string, value: string) => ({
  name,
  defaultValue: { kind: "StringLiteral" as const, value, span: SPAN },
  span: SPAN,
});

const FACTANAL_PARAMETERS = [
  "x",
  "factors",
  "data",
  "covmat",
  "n.obs",
  "subset",
  "na.action",
  "start",
  "scores",
  "rotation",
  "control",
  "...",
] as const;

// The fitting code ships as a preloaded chunk; runtime values reach it through these helpers.
const helpers = {
  FACTANAL_PARAMETERS,
  REvaluationError,
  RTypeMismatchError,
  RUnsupportedFeatureError,
  R_NULL,
  characterVector,
  createForcedPromise,
  doubleVector,
  isMissing,
  listValue,
  logicalVector,
  lookupBinding,
  vectorDimensions,
  vectorNames,
  withAttribute,
  withClasses,
  withDimensions,
  withNames,
  matchBuiltinArguments,
  BOX_OPTIMIZATION_BACKEND_STATE_KEY,
  symmetricEigenDecomposition,
  regularizedGammaProbability,
};
export type FactorAnalysisHelpers = typeof helpers;
export const factorAnalysisAsset = import("./factor-analysis.js").then(({ createFactorAnalysis }) =>
  createFactorAnalysis(helpers),
);

export const FACTOR_ANALYSIS_BUILTIN_SPECS: readonly FactorAnalysisBuiltinSpec[] = [
  {
    name: "factanal",
    parameters: FACTANAL_PARAMETERS,
    compatibility: "numeric",
    implementation: async (invocation) => (await factorAnalysisAsset).builtinFactanal(invocation),
    formals: [
      missingFormal("x"),
      missingFormal("factors"),
      nullFormal("data"),
      nullFormal("covmat"),
      {
        name: "n.obs",
        defaultValue: { kind: "Identifier" as const, name: "NA", span: SPAN },
        span: SPAN,
      },
      missingFormal("subset"),
      missingFormal("na.action"),
      nullFormal("start"),
      stringFormal("scores", "none"),
      stringFormal("rotation", "varimax"),
      nullFormal("control"),
      missingFormal("..."),
    ],
  },
  {
    name: "loadings",
    parameters: ["x", "..."],
    compatibility: "numeric",
    implementation: async (invocation) => (await factorAnalysisAsset).builtinLoadings(invocation),
    formals: [missingFormal("x"), missingFormal("...")],
  },
  {
    name: "varimax",
    parameters: ["x", "normalize", "eps"],
    compatibility: "numeric",
    implementation: async (invocation) => (await factorAnalysisAsset).builtinVarimax(invocation),
    formals: [
      missingFormal("x"),
      {
        name: "normalize",
        defaultValue: { kind: "LogicalLiteral" as const, value: true, span: SPAN },
        span: SPAN,
      },
      {
        name: "eps",
        defaultValue: { kind: "DoubleLiteral" as const, value: 1e-5, span: SPAN },
        span: SPAN,
      },
    ],
  },
];
