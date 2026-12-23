import { REvaluationError } from "./errors.js";
import type { AstNode } from "@nativr/ast";
import type {
  RActiveBinding,
  RBinding,
  RBuiltin,
  RClosure,
  REnvironment,
  RPromise,
  RValue,
} from "./values.js";

let nextEnvironmentId = 1;

/** Create one mutable lexical environment. */
export function createEnvironment(parent: REnvironment | null, hashed = false): REnvironment {
  return {
    type: "environment",
    id: nextEnvironmentId++,
    parent,
    attributes: new Map(),
    hashed,
    locked: false,
    lockedBindings: new Set(),
    bindings: new Map(),
  };
}

/** The environment a value denotes: itself, or the data part of an object whose S4 class extends
 * "environment". Such an object is a value, but every copy of it shares that environment. */
export function environmentOf(value: RValue): REnvironment | undefined {
  if (value.type === "environment") return value;
  if (value.type !== "list" || value.s4 !== true) return undefined;
  const names = value.attributes.get("names");
  const data =
    names?.type === "character" ? value.values[names.values.indexOf(".xData")] : undefined;
  return data?.type === "environment" ? data : undefined;
}

/** Replace an environment parent while preserving R's acyclic lexical-chain invariant. */
export function setParentEnvironment(environment: REnvironment, parent: REnvironment): void {
  for (let current: REnvironment | null = parent; current !== null; current = current.parent) {
    if (current === environment) {
      throw new REvaluationError("NRE2141", "cycles in parent chains are not allowed");
    }
  }
  environment.parent = parent;
}

/** Install or replace a binding in one environment. */
export function setBinding(environment: REnvironment, name: string, value: RBinding): void {
  if (environment.lockedBindings.has(name)) {
    throw new REvaluationError("NRE2012", `Cannot change locked binding '${name}'.`);
  }
  if (environment.locked && !environment.bindings.has(name)) {
    throw new REvaluationError("NRE2012", `Cannot add binding '${name}' to a locked environment.`);
  }
  environment.bindings.set(name, value);
}

/** Install or replace a function-backed active binding without invoking it. */
export function setActiveBinding(
  environment: REnvironment,
  name: string,
  callable: RClosure | RBuiltin,
): RActiveBinding {
  const existing = environment.bindings.get(name);
  if (existing !== undefined && existing.type !== "active-binding") {
    throw new REvaluationError("NRE2141", `Symbol '${name}' already has a regular binding.`);
  }
  const binding = { type: "active-binding", callable } satisfies RActiveBinding;
  setBinding(environment, name, binding);
  return binding;
}

/** Remove an unlocked binding while respecting environment and per-binding locks. */
export function removeBinding(environment: REnvironment, name: string): boolean {
  if (environment.lockedBindings.has(name)) {
    throw new REvaluationError("NRE2012", `Cannot remove locked binding '${name}'.`);
  }
  if (environment.locked) {
    throw new REvaluationError(
      "NRE2012",
      `Cannot remove binding '${name}' from a locked environment.`,
    );
  }
  return environment.bindings.delete(name);
}

/** Resolve a binding through the lexical parent chain. */
export function lookupBinding(environment: REnvironment, name: string): RBinding | undefined {
  let current: REnvironment | null = environment;
  while (current !== null) {
    const value = current.bindings.get(name);
    if (value !== undefined) return value;
    current = current.parent;
  }
  return undefined;
}

/** Construct an unforced lazy promise, optionally recording an omitted defaulted argument. */
export function createPromise(
  expression: AstNode,
  environment: REnvironment,
  missing = false,
): RPromise {
  return {
    type: "promise",
    expression,
    environment,
    missing,
    state: "unforced",
    value: undefined,
  };
}

/** Construct an omitted argument with no default expression. */
export function createMissingPromise(environment: REnvironment, name?: string): RPromise {
  return {
    type: "promise",
    expression: null,
    environment,
    missing: true,
    ...(name === undefined ? {} : { missingName: name }),
    state: "unforced",
    value: undefined,
  };
}

/** Construct a promise that is already forced, optionally retaining its originating R syntax. */
export function createForcedPromise(
  value: RValue,
  environment: REnvironment,
  expression: AstNode | null = null,
): RPromise {
  return {
    type: "promise",
    expression,
    environment,
    missing: false,
    state: "forced",
    value,
  };
}

/**
 * Force a promise exactly once, memoize success, and reject recursive self-forcing.
 */
export async function forcePromise(
  promise: RPromise,
  evaluate: (expression: AstNode, environment: REnvironment) => Promise<RValue>,
): Promise<RValue> {
  if (promise.state === "forced") {
    if (promise.value === undefined) {
      throw new REvaluationError("NRE2011", "A forced promise has no memoized value.");
    }
    return promise.value;
  }
  if (promise.state === "forcing") {
    throw new REvaluationError("NRE2010", "Promise is already under evaluation.");
  }
  if (promise.expression === null) {
    throw new REvaluationError("NRE2006", missingArgumentMessage(promise));
  }

  promise.state = "forcing";
  try {
    const value = await evaluate(promise.expression, promise.environment);
    promise.value = value;
    promise.state = "forced";
    return value;
  } catch (error) {
    promise.state = "unforced";
    throw error;
  }
}

/** Whether a name in one call frame denotes an omitted argument, following forwarded arguments.
 * Enclosing frames do not count: GNU R reports their missing arguments as errors. */
function isOmittedArgument(
  name: string,
  environment: REnvironment,
  visited: Set<RPromise> | undefined,
): boolean {
  const position = /^\.\.([1-9][0-9]*)$/u.exec(name)?.[1];
  let binding = environment.bindings.get(position === undefined ? name : "...");
  if (position !== undefined && binding?.type === "dots")
    binding = binding.arguments[Number(position) - 1]?.promise;
  if (binding?.type === "symbol") return binding.name === "";
  if (binding?.type !== "promise") return false;
  if (binding.missing) return binding.expression === null;
  if (binding.state === "forced")
    return binding.value?.type === "symbol" && binding.value.name === "";
  if (binding.expression?.kind !== "Identifier" || visited?.has(binding)) return false;
  return isOmittedArgument(
    binding.expression.name,
    binding.environment,
    (visited ?? new Set()).add(binding),
  );
}

/** Whether subscript syntax is empty, or names an omitted argument of the current call. A method
 * that evaluates its subscripts accepts only the first: `forwarded` is false there. */
export function isMissingSubscript(
  expression: AstNode | null | undefined,
  environment: REnvironment,
  forwarded = true,
): boolean {
  if (expression?.kind === "UnsupportedExpression")
    return expression.feature === "missing argument";
  return (
    forwarded &&
    expression?.kind === "Identifier" &&
    isOmittedArgument(expression.name, environment, undefined)
  );
}

/** The same test for a prepared argument. Arguments expanded from dots belong to another call. */
export function isMissingSubscriptArgument(
  promise: RPromise,
  environment: REnvironment,
  forwarded = true,
): boolean {
  return (
    promise.missing ||
    (promise.environment === environment &&
      isMissingSubscript(promise.expression, environment, forwarded))
  );
}

/** Classes whose GNU R methods evaluate the subscripts, so a forwarded omitted one is an error.
 * Their storage is handled here, without a method that would force it. */
const SUBSCRIPT_FORCING_CLASSES: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  [
    "[",
    new Set([
      "AsIs",
      "Date",
      "Dlist",
      "POSIXct",
      "difftime",
      "factor",
      "formula",
      "hexmode",
      "listof",
      "noquote",
      "octmode",
      "roman",
      "simple.list",
      "table",
      "ts",
    ]),
  ],
  ["[[", new Set(["Date", "POSIXct", "POSIXlt", "factor", "numeric_version"])],
  ["[<-", new Set(["Date", "POSIXct", "difftime", "factor", "ts"])],
  ["[[<-", new Set(["factor", "numeric_version"])],
]);

/** Whether an omitted argument forwarded as a subscript of this object counts as empty. */
export function acceptsForwardedMissingSubscript(target: RValue, generic: string): boolean {
  const classes = "attributes" in target ? target.attributes.get("class") : undefined;
  if (classes?.type !== "character") return true;
  const forcing = SUBSCRIPT_FORCING_CLASSES.get(generic);
  return !classes.values.some((name) => forcing?.has(name));
}

/** The subscript a data-frame `[[` reports as omitted. It reads the column of a cell first. */
export function omittedFrameSubscript(
  indices: readonly (RValue | undefined)[],
): number | undefined {
  return (indices.length > 1 ? [1, 0] : [0]).find((position) => indices[position] === undefined);
}

/** The error for a subscript left empty in the call, which has no name of its own to report. */
export function omittedFrameSubscriptError(count: number, position: number): REvaluationError {
  const name = count > 1 ? `..${position + 1}` : "i";
  return new REvaluationError("NRE2103", `argument "${name}" is missing, with no default`);
}

/** Render the name at the missing promise's origin without forcing forwarded arguments. */
export function missingArgumentMessage(promise: RPromise): string {
  return `argument${promise.missingName === undefined ? "" : ` "${promise.missingName}"`} is missing, with no default`;
}
