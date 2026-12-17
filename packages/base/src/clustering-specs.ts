import type { BuiltinDefinition, BuiltinInvocation, RValue } from "@nativr/runtime";

import {
  REvaluationError,
  RTypeMismatchError,
  R_NULL,
  characterVector,
  dataFrameRowCount,
  dataFrameRowNames as rowNameVector,
  doubleVector,
  factorLevels,
  integerVector,
  isAtomic,
  isDataFrame,
  isFactor,
  isMissing,
  listValue,
  logicalVector,
  objectClasses,
  vectorDimensions,
  vectorNames,
  withAttribute,
  withClasses,
  withDimensions,
  withNames,
} from "@nativr/runtime";
import { matchBuiltinArguments } from "./arguments.js";
import { nextRandom, randomState } from "./random.js";

const helpers = {
  REvaluationError,
  RTypeMismatchError,
  R_NULL,
  characterVector,
  dataFrameRowCount,
  rowNameVector,
  doubleVector,
  factorLevels,
  integerVector,
  isAtomic,
  isDataFrame,
  isFactor,
  isMissing,
  listValue,
  logicalVector,
  objectClasses,
  vectorDimensions,
  vectorNames,
  withAttribute,
  withClasses,
  withDimensions,
  withNames,
  matchBuiltinArguments,
  nextRandom,
  randomState,
};
export type ClusteringHelpers = typeof helpers;
export const clusteringAsset = import("./clustering.js").then(({ createClustering }) =>
  createClustering(helpers),
);

export interface ClusteringBuiltinSpec {
  readonly name: string;
  readonly parameters: readonly string[];
  readonly compatibility: "numeric" | "behavioral";
  readonly implementation: (invocation: BuiltinInvocation) => Promise<RValue>;
  readonly formals?: BuiltinDefinition["formals"];
}

const CLUSTERING_SPAN = Object.freeze({
  start: Object.freeze({ offset: 0, line: 1, column: 1 }),
  end: Object.freeze({ offset: 0, line: 1, column: 1 }),
});

const missingFormal = (name: string) => ({ name, span: CLUSTERING_SPAN });
const stringFormal = (name: string, value: string) => ({
  name,
  defaultValue: { kind: "StringLiteral" as const, value, span: CLUSTERING_SPAN },
  span: CLUSTERING_SPAN,
});
const logicalFormal = (name: string, value: boolean) => ({
  name,
  defaultValue: { kind: "LogicalLiteral" as const, value, span: CLUSTERING_SPAN },
  span: CLUSTERING_SPAN,
});
const numericFormal = (name: string, value: number) => ({
  name,
  defaultValue: { kind: "NumericLiteral" as const, value, span: CLUSTERING_SPAN },
  span: CLUSTERING_SPAN,
});
const nullFormal = (name: string) => ({
  name,
  defaultValue: { kind: "NullLiteral" as const, span: CLUSTERING_SPAN },
  span: CLUSTERING_SPAN,
});

export const CLUSTERING_BUILTIN_SPECS: readonly ClusteringBuiltinSpec[] = [
  {
    name: "dist",
    parameters: ["x", "method", "diag", "upper", "p"],
    compatibility: "behavioral",
    implementation: async (invocation) => (await clusteringAsset).builtinDist(invocation),
    formals: [
      missingFormal("x"),
      stringFormal("method", "euclidean"),
      logicalFormal("diag", false),
      logicalFormal("upper", false),
      numericFormal("p", 2),
    ],
  },
  {
    name: "as.dist",
    parameters: ["m", "diag", "upper"],
    compatibility: "behavioral",
    implementation: async (invocation) => (await clusteringAsset).builtinAsDist(invocation),
    formals: [missingFormal("m"), logicalFormal("diag", false), logicalFormal("upper", false)],
  },
  {
    name: "as.dist.default",
    parameters: ["m", "diag", "upper"],
    compatibility: "behavioral",
    implementation: async (invocation) => (await clusteringAsset).builtinAsDist(invocation),
    formals: [missingFormal("m"), logicalFormal("diag", false), logicalFormal("upper", false)],
  },
  {
    name: "as.matrix.dist",
    parameters: ["x", "..."],
    compatibility: "behavioral",
    implementation: async (invocation) => (await clusteringAsset).builtinAsMatrixDist(invocation),
    formals: [missingFormal("x"), missingFormal("...")],
  },
  {
    name: "hclust",
    parameters: ["d", "method", "members"],
    compatibility: "behavioral",
    implementation: async (invocation) => (await clusteringAsset).builtinHclust(invocation),
    formals: [missingFormal("d"), stringFormal("method", "complete"), nullFormal("members")],
  },
  {
    name: "cutree",
    parameters: ["tree", "k", "h"],
    compatibility: "behavioral",
    implementation: async (invocation) => (await clusteringAsset).builtinCutree(invocation),
    formals: [missingFormal("tree"), nullFormal("k"), nullFormal("h")],
  },
  {
    name: "as.dendrogram",
    parameters: ["object", "..."],
    compatibility: "behavioral",
    implementation: async (invocation) => (await clusteringAsset).builtinAsDendrogram(invocation),
    formals: [missingFormal("object"), missingFormal("...")],
  },
  {
    name: "as.dendrogram.hclust",
    parameters: ["object", "hang", "check", "..."],
    compatibility: "behavioral",
    implementation: async (invocation) => (await clusteringAsset).builtinAsDendrogram(invocation),
    formals: [
      missingFormal("object"),
      numericFormal("hang", -1),
      logicalFormal("check", true),
      missingFormal("..."),
    ],
  },
  {
    name: "order.dendrogram",
    parameters: ["x"],
    compatibility: "behavioral",
    implementation: async (invocation) =>
      (await clusteringAsset).builtinOrderDendrogram(invocation),
    formals: [missingFormal("x")],
  },
  {
    name: "kmeans",
    parameters: ["x", "centers", "iter.max", "nstart", "algorithm", "trace"],
    compatibility: "numeric",
    implementation: async (invocation) => (await clusteringAsset).builtinKmeans(invocation),
  },
];
