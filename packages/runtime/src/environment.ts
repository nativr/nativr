import { REvaluationError, recordErrorConditionClasses } from "./errors.js";
import type { NativRError } from "./errors.js";
import type { AstNode } from "@nativr/ast";
import type {
  RActiveBinding,
  RBinding,
  RBuiltin,
  RClosure,
  REnvironment,
  RPromise,
  RSymbol,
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
    formalCount: 0,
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
  if (environment.formalCount > 0) {
    const position = [...environment.bindings.keys()].indexOf(name);
    if (position >= 0 && position < environment.formalCount) environment.formalCount -= 1;
  }
  return environment.bindings.delete(name);
}

/** Binding names in the order that unsorted listings use. A hashed environment keeps the order of
 * insertion. A call frame gives its newest variables first, then its formals as declared. */
export function environmentNames(environment: REnvironment): string[] {
  const names = [...environment.bindings.keys()];
  if (environment.hashed) return names;
  const formals = names.splice(0, environment.formalCount);
  return [...names.reverse(), ...formals];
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
    throw new REvaluationError("NRE2010", PROMISE_CYCLE_MESSAGE);
  }
  if (promise.expression === null) {
    throw missingArgumentError(promise.missingName);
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

/** What a name denotes in one call frame: a promise to follow, or whether it is omitted. A frame
 * holds its formals and `..N`. Names of enclosing frames are ordinary variables there. */
function frameArgument(name: string, environment: REnvironment): RPromise | boolean {
  const position = name.startsWith("..") ? /^\.\.([1-9][0-9]*)$/u.exec(name)?.[1] : undefined;
  if (position === undefined) {
    const binding = environment.bindings.get(name);
    if (binding?.type === "symbol") return binding.name === "";
    return binding?.type === "promise" ? binding : false;
  }
  const dots = environment.bindings.get("...");
  return dots?.type === "dots" && (dots.arguments[Number(position) - 1]?.promise ?? true);
}

/** Whether an argument was left out: empty in its call, or a bare name that stands for an omitted
 * argument of the frame that wrote it. A default counts as the argument it names, so a chain of
 * defaults is followed to its end, and one that returns to its start has no value. */
export function isOmittedArgument(argument: RPromise): boolean {
  let current = argument;
  let visited: Set<RPromise> | undefined;
  while (true) {
    if (current.expression === null) return current.missing;
    if (current.expression.kind !== "Identifier") return false;
    if (current.state === "forced" && !isEmptySymbol(current.value)) return false;
    const next = frameArgument(current.expression.name, current.environment);
    if (typeof next === "boolean") return next;
    if (next === current || visited?.has(next) === true) return true;
    (visited ??= new Set()).add(current);
    current = next;
  }
}

/** Whether a formal has no value of its own: it was left out, or it uses its default. */
export function isMissingFormal(formal: RPromise | undefined): boolean {
  return formal === undefined || formal.missing || isOmittedArgument(formal);
}

/** Whether a name used as an argument in this frame stands for an omitted one. */
export function isOmittedName(name: string, environment: REnvironment): boolean {
  const argument = frameArgument(name, environment);
  return typeof argument === "boolean" ? argument : isOmittedArgument(argument);
}

const EMPTY_SYMBOL: RSymbol = Object.freeze({ type: "symbol", name: "" });

/** Whether a value is the empty symbol, which stands for an empty argument in calls and lists. */
export function isEmptySymbol(value: RBinding | undefined): boolean {
  return value?.type === "symbol" && value.name === "";
}

/** The value a variable holds when its argument was omitted: the empty symbol, or undefined for
 * any other binding. Nothing is evaluated. */
export function omittedBindingValue(binding: RBinding): RSymbol | undefined {
  return (binding.type === "promise" && binding.missing && binding.expression === null) ||
    (binding.type === "dots" && binding.arguments.length === 0)
    ? EMPTY_SYMBOL
    : undefined;
}

/** Which omitted arguments of its caller an object accepts as empty subscripts. "call" follows
 * names written in the subscript call itself, and "any" also those that arrived through dots. */
export type ForwardedSubscripts = "none" | "call" | "any";

/** Whether subscript syntax is empty, or names an omitted argument of the current call. A method
 * that evaluates its subscripts accepts only the first: `forwarded` is "none" there. */
export function isMissingSubscript(
  expression: AstNode | null | undefined,
  environment: REnvironment,
  forwarded: ForwardedSubscripts = "call",
): boolean {
  if (expression?.kind === "UnsupportedExpression")
    return expression.feature === "missing argument";
  return (
    forwarded !== "none" &&
    expression?.kind === "Identifier" &&
    isOmittedName(expression.name, environment)
  );
}

/** The same test for a prepared argument. Arguments expanded from dots belong to another call. */
export function isMissingSubscriptArgument(
  promise: RPromise,
  environment: REnvironment,
  forwarded: ForwardedSubscripts = "call",
): boolean {
  return (
    promise.missing ||
    ((forwarded === "any" || promise.environment === environment) &&
      isMissingSubscript(promise.expression, promise.environment, forwarded))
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

/** Which omitted arguments forwarded as subscripts of this object count as empty. A data frame's
 * method tests its own formals, so it follows names from any frame. */
export function forwardedMissingSubscripts(target: RValue, generic: string): ForwardedSubscripts {
  const classes = "attributes" in target ? target.attributes.get("class") : undefined;
  if (classes?.type !== "character") return "call";
  const forcing = SUBSCRIPT_FORCING_CLASSES.get(generic);
  if (classes.values.some((name) => forcing?.has(name))) return "none";
  return classes.values.includes("data.frame") ? "any" : "call";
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

/** The error for reading an omitted argument. A variable access has its own condition class. */
export function missingArgumentError(name: string | undefined): NativRError {
  const error = new REvaluationError("NRE2006", missingArgumentMessage(name));
  if (name !== undefined)
    recordErrorConditionClasses(error, ["getvarError", "missingArgError", "error", "condition"]);
  return error;
}

export const PROMISE_CYCLE_MESSAGE =
  "promise already under evaluation: recursive default argument reference or earlier problems?";

/** The error text for `..N` and `...elt(N)` past the end of the dots. */
export function fewerDotsMessage(position: number): string {
  return `the ... list contains fewer than ${position} element${position === 1 ? "" : "s"}`;
}

/** Name the omitted variable, or nothing for an argument left empty in its call. */
export function missingArgumentMessage(name: string | undefined): string {
  return `argument${name === undefined ? "" : ` "${name}"`} is missing, with no default`;
}
