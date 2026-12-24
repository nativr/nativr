import type { FunctionExpressionNode, ProgramNode } from "@nativr/ast";
import { REvaluationError } from "@nativr/runtime";

export const BASE_CLOSURE_NAMES = [
  "identity",
  "force",
  "Negate",
  "Filter",
  "Find",
  "Position",
  "loadNamespace",
  "[[<-.POSIXlt",
  "[[.numeric_version",
  "[<-.numeric_version",
  "[[<-.numeric_version",
  "is.na<-.numeric_version",
  "+.Date",
  "-.Date",
  "Ops.Date",
  "Math.Date",
  "Summary.Date",
  "c.Date",
  "format.Date",
  "print.Date",
  "-.POSIXt",
  "Ops.POSIXt",
  "Summary.POSIXct",
  "print.POSIXct",
  "print.POSIXlt",
  "format.difftime",
  "print.difftime",
  "as.double.difftime",
  "Ops.difftime",
  "*.difftime",
  "/.difftime",
  "Math.difftime",
  "Summary.difftime",
  "c.difftime",
  "format.factor",
  "print.noquote",
  "format.pval",
  "print.htest",
  "Ops.ordered",
  "print.lm",
  "print.summary.lm",
  "print.logLik",
  "months.Date",
  "logLik.lm",
  "AIC",
  "AIC.default",
  "ppois",
  "print.ftable",
  "summary.table",
  "print.summary.table",
  "stem",
  "polyroot",
  "quit",
  "q",
  ".rankTest",
] as const;

// Startup accepts closure literals only. Their bodies run at call time, so there
// are no initialization dependencies or top-level calls into user code.
export function compileBaseClosures(parse: (source: string) => ProgramNode, text: string) {
  const pending = new Set<string>(BASE_CLOSURE_NAMES);
  const declarations = new Map<string, FunctionExpressionNode>();
  const invalid = () => new REvaluationError("NRE2254", "Invalid base-functional-v1 declaration.");
  const { body } = parse(text);
  if (body.length !== pending.size) throw invalid();
  for (const node of body) {
    if (
      node.kind !== "AssignmentExpression" ||
      node.operator !== "<-" ||
      node.value.kind !== "FunctionExpression" ||
      !pending.delete(node.target.name)
    ) {
      throw invalid();
    }
    declarations.set(node.target.name, node.value);
  }
  return declarations;
}

export const closurePackages = new Map([
  ["logLik.lm", "stats"],
  ["AIC", "stats"],
  ["AIC.default", "stats"],
  ["ppois", "stats"],
  ["print.ftable", "stats"],
  ["stem", "graphics"],
  [".rankTest", "stats"],
]);
