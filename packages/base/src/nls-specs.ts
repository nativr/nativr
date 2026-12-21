import {
  REvaluationError,
  R_NULL,
  RTypeMismatchError,
  RUnsupportedFeatureError,
  characterVector,
  createEnvironment,
  doubleVector,
  integerVector,
  isDataFrame,
  isMissing,
  languageValue,
  listValue,
  logicalVector,
  objectAttributes,
  objectClasses,
  setBinding,
  subsetTwoDimensions,
  vectorDimensions,
  vectorNames,
  withAttribute,
  withClasses,
  withDimensions,
  withNames,
} from "@nativr/runtime";
import type { BuiltinDefinition, BuiltinInvocation, RAttributes, RValue } from "@nativr/runtime";

import { matchBuiltinArguments } from "./arguments.js";

export interface NlsBuiltinSpec {
  readonly name:
    | "getInitial"
    | "nls"
    | "nls.control"
    | "plot.profile.nls"
    | "predict.nls"
    | "profile"
    | "profile.nls"
    | "SSfol"
    | "summary.nls";
  readonly parameters: readonly string[];
  readonly compatibility: "behavioral" | "numeric";
  readonly attributes?: RAttributes;
  readonly implementation: (invocation: BuiltinInvocation) => Promise<RValue>;
}

const NLS_PARAMETERS = [
  "formula",
  "data",
  "start",
  "control",
  "algorithm",
  "trace",
  "subset",
  "weights",
  "na.action",
  "model",
  "lower",
  "upper",
  "...",
] as const;

const helpers = {
  REvaluationError,
  R_NULL,
  RTypeMismatchError,
  RUnsupportedFeatureError,
  characterVector,
  createEnvironment,
  doubleVector,
  integerVector,
  isDataFrame,
  isMissing,
  languageValue,
  listValue,
  logicalVector,
  objectAttributes,
  objectClasses,
  setBinding,
  subsetTwoDimensions,
  vectorDimensions,
  vectorNames,
  withAttribute,
  withClasses,
  withDimensions,
  withNames,
  matchBuiltinArguments,
  NLS_PARAMETERS,
};
export type NlsHelpers = typeof helpers;
export const nlsAsset = import("./nls.js").then((m) => m.createNls(helpers));
const NLS_SYNTHETIC_SPAN = Object.freeze({
  start: Object.freeze({ offset: 0, line: 1, column: 1 }),
  end: Object.freeze({ offset: 0, line: 1, column: 1 }),
});

const SSFOL_INITIAL_DEFINITION: BuiltinDefinition = {
  package: "stats",
  name: "SSfol.initial",
  kind: "regular",
  formals: ["mCall", "data", "LHS", "..."].map((name) => ({
    name,
    span: NLS_SYNTHETIC_SPAN,
  })),
  metadata: {
    compatibilityLevel: "numeric",
    supportedArguments: ["mCall", "data", "LHS", "..."],
  },
  implementation: async (invocation) => (await nlsAsset).builtinSsFolInitial(invocation),
};

const SSFOL_INITIAL: RValue = {
  type: "builtin",
  definition: SSFOL_INITIAL_DEFINITION,
};

export const NLS_BUILTIN_SPECS: readonly NlsBuiltinSpec[] = [
  {
    name: "getInitial",
    parameters: ["object", "data", "..."],
    compatibility: "numeric",
    implementation: async (invocation) => (await nlsAsset).builtinGetInitial(invocation),
  },
  {
    name: "SSfol",
    parameters: ["Dose", "input", "lKe", "lKa", "lCl"],
    compatibility: "numeric",
    attributes: new Map<string, RValue>([
      ["initial", SSFOL_INITIAL],
      ["pnames", characterVector(["lKe", "lKa", "lCl"])],
      ["class", characterVector(["selfStart"])],
    ]),
    implementation: async (invocation) => (await nlsAsset).builtinSsFol(invocation),
  },
  {
    name: "nls.control",
    parameters: [
      "maxiter",
      "tol",
      "minFactor",
      "printEval",
      "warnOnly",
      "scaleOffset",
      "nDcentral",
    ],
    compatibility: "behavioral",
    implementation: async (invocation) => (await nlsAsset).builtinNlsControl(invocation),
  },
  {
    name: "nls",
    parameters: NLS_PARAMETERS,
    compatibility: "numeric",
    implementation: async (invocation) => (await nlsAsset).builtinNls(invocation),
  },
  {
    name: "profile",
    parameters: ["fitted", "..."],
    compatibility: "behavioral",
    implementation: async (invocation) => (await nlsAsset).builtinProfile(invocation),
  },
  {
    name: "profile.nls",
    parameters: ["fitted", "which", "alpha", "maxpts", "delta.t", "..."],
    compatibility: "numeric",
    implementation: async (invocation) => (await nlsAsset).builtinProfileNls(invocation),
  },
  {
    name: "summary.nls",
    parameters: ["object", "correlation", "symbolic.cor", "..."],
    compatibility: "numeric",
    implementation: async (invocation) => (await nlsAsset).builtinSummaryNls(invocation),
  },
  {
    name: "plot.profile.nls",
    parameters: ["x", "y", "..."],
    compatibility: "behavioral",
    implementation: async (invocation) => (await nlsAsset).builtinPlotProfileNls(invocation),
  },
  {
    name: "predict.nls",
    parameters: ["object", "newdata", "se.fit", "scale", "df", "interval", "level", "..."],
    compatibility: "numeric",
    implementation: async (invocation) => (await nlsAsset).builtinPredictNls(invocation),
  },
];
