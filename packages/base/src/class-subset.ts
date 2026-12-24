import {
  createForcedPromise,
  createMissingPromise,
  doubleVector,
  integerVector,
  isAtomic,
  isDataFrame,
  isMissing,
  isVector,
  logicalVector,
  R_NULL,
  replaceDimensions,
  replaceVectorSubset,
  REvaluationError,
  RTypeMismatchError,
  subsetDimensions,
  subsetFrame,
  subsetVector,
  vectorClasses,
  vectorDimensions,
  withoutClasses,
} from "@nativr/runtime";
import type { CallExpressionNode } from "@nativr/ast";
import type {
  BuiltinCallArgument,
  BuiltinInvocation,
  FrameOperation,
  RDoubleVector,
  RIntegerVector,
  RLogicalVector,
  RPairlist,
  RValue,
  RVector,
} from "@nativr/runtime";

type Subscript = RValue | undefined;

const SYNTHETIC_SPAN = {
  start: { offset: 0, line: 1, column: 1 },
  end: { offset: 0, line: 1, column: 1 },
} as const;
const SUBSET_CALL = nextMethodCall({ kind: "StringLiteral", value: "[", span: SYNTHETIC_SPAN });
const VALUE_NAME = { kind: "Identifier", name: "value", span: SYNTHETIC_SPAN } as const;

/**
 * `x[i]` or `x[i, j, drop = drop]` inside a library function. The class of `x` may define the `[`
 * method; a value without a class takes the default directly. Undefined is an empty subscript.
 * Only more than one subscript, or a given `drop`, passes `drop` on.
 */
export function subsetObject(
  value: RVector | RPairlist,
  subscripts: readonly Subscript[],
  invocation: BuiltinInvocation,
  drop: boolean | undefined = subscripts.length > 1 ? false : undefined,
): RValue | Promise<RValue> {
  const { context } = invocation;
  if (value.type === "list" && isDataFrame(value) && vectorClasses(value)?.length === 1)
    return invocation.runFrameProgram(
      subsetFrame(value, subscripts, drop === true, drop === true, context),
    );
  if (
    subscripts.length === 1 &&
    drop === undefined &&
    isVector(value) &&
    value.s4 !== true &&
    value.attributes.has("class") &&
    !value.attributes.has("dim")
  )
    return invocation.runFrameProgram(selectElements(value, subscripts));
  if (value.attributes.has("class"))
    return invokeSubscript(
      "[",
      [value, ...subscripts],
      drop === undefined ? undefined : { name: "drop", value: logicalVector([drop]) },
      invocation,
    );
  // One subscript on a one-dimensional array keeps its dimension.
  return subscripts.length > 1 || vectorDimensions(value)?.length === 1
    ? subsetDimensions(value, subscripts, drop ?? true, context)
    : subsetVector(value, subscripts[0], context);
}

/** One selection that the class of the value may define, as for a data-frame column. */
function* selectElements(
  object: RVector,
  indices: readonly Subscript[],
): Generator<FrameOperation, RValue, RValue> {
  return yield { generic: "[", object, indices };
}

/**
 * `length(x)` inside a library function. The class of `x` may define the number of its elements,
 * which for a record or a POSIXlt value is not the number of its components.
 */
export function objectLength(
  value: RVector | RPairlist,
  invocation: BuiltinInvocation,
): number | Promise<number> {
  return value.attributes.has("class") ? dispatchedLength(value, invocation) : value.length;
}

async function dispatchedLength(
  value: RVector | RPairlist,
  invocation: BuiltinInvocation,
): Promise<number> {
  const environment = invocation.globalEnvironment();
  const length =
    isAtomic(value) && value.s4 !== true
      ? await invocation.dispatchS3IfPresent(
          "length",
          value,
          [{ promise: createForcedPromise(value, environment) }],
          false,
          0,
          undefined,
          environment,
        )
      : await invocation.invoke(await baseCallable("length", invocation), [{ value }], environment);
  if (length === undefined) return value.length;
  const count =
    (length.type === "integer" || length.type === "double" || length.type === "logical") &&
    length.length === 1 &&
    !isMissing(length, 0)
      ? Math.trunc(length.values[0] ?? Number.NaN)
      : Number.NaN;
  if (!Number.isSafeInteger(count) || count < 0)
    throw new RTypeMismatchError("NRT3150", "invalid 'length' argument");
  return count;
}

/** `x[i] <- value` or `x[i, ] <- value` inside a library function. */
export function replaceObject(
  value: RVector | RPairlist,
  subscripts: readonly Subscript[],
  replacement: RValue,
  invocation: BuiltinInvocation,
): RValue | Promise<RValue> {
  if (value.attributes.has("class"))
    return invokeSubscript(
      "[<-",
      [value, ...subscripts],
      { name: "value", value: replacement },
      invocation,
    );
  return subscripts.length > 1
    ? replaceDimensions(value, subscripts, replacement, invocation.context)
    : replaceVectorSubset(value, subscripts[0], replacement, invocation.context);
}

/** A class whose elements are numbers, with a `[<-` method that converts the value to it. */
type NumberClass = "Date" | "POSIXct" | "difftime";

/**
 * The method's call of its default, when the value has the class or is NA and so needs no work:
 * storing its numbers in `x` is all that is left.
 */
export function defaultReplacementCall(
  className: NumberClass,
): (arguments_: readonly BuiltinCallArgument[]) => CallExpressionNode | undefined {
  const call = nextMethodCall(
    className === "difftime"
      ? { kind: "StringLiteral", value: "[<-", span: SYNTHETIC_SPAN }
      : { kind: "Identifier", name: ".Generic", span: SYNTHETIC_SPAN },
  );
  return (arguments_) => {
    const last = arguments_.length - 1;
    const x = arguments_[0]?.promise.value;
    const value = arguments_[last]?.promise.value;
    if (
      last < 1 ||
      arguments_[last]?.name !== "value" ||
      !isNumberObject(x) ||
      (!isNumberObject(value) && value?.type !== "logical") ||
      arguments_.some((argument, index) => index < last && argument.name !== undefined)
    )
      return undefined;
    return (className !== "difftime" || last <= 2) && storesNumbers(className, x, value)
      ? call
      : undefined;
  };
}

function nextMethodCall(generic: CallExpressionNode["arguments"][number]["value"]) {
  return {
    kind: "CallExpression",
    callee: { kind: "Identifier", name: "NextMethod", span: SYNTHETIC_SPAN },
    arguments: [{ value: generic, span: SYNTHETIC_SPAN }],
    span: SYNTHETIC_SPAN,
  } satisfies CallExpressionNode;
}

/** Whether the `[<-` method of the class stores the numbers of the value as they are. */
function storesNumbers(
  className: NumberClass,
  x: RIntegerVector | RDoubleVector,
  value: RLogicalVector | RIntegerVector | RDoubleVector,
): boolean {
  const sameClass =
    className === "difftime"
      ? vectorClasses(value)?.includes(className) === true &&
        sameText(x.attributes.get("units") ?? R_NULL, value.attributes.get("units"))
      : value.length > 0 && vectorClasses(value)?.[0] === className;
  return sameClass || (x.type === "double" && isPlainMissing(value));
}

/** The default call of the `[` method for plain positions, which leave only elements to copy. */
export function defaultSubsetCall(
  arguments_: readonly BuiltinCallArgument[],
): CallExpressionNode | undefined {
  const [x, index] = arguments_.map(({ promise }) => promise.value);
  return arguments_.length === 2 &&
    isNumberObject(x) &&
    !x.attributes.has("dim") &&
    index?.type === "integer" &&
    index.attributes.size === 0 &&
    index.values.every((position) => position >= 0)
    ? SUBSET_CALL
    : undefined;
}

/**
 * Whether `x[i] <- value` only stores the numbers of the value, so that several such values can be
 * joined and stored by one call. `x` and the value have the same class, or the value is all NA.
 */
export function storesUnchanged(x: RValue, value: RValue): value is RealVector {
  const className = isNumberObject(x) ? vectorClasses(x)?.[0] : undefined;
  return (
    isNumberObject(x) &&
    (className === "Date" || className === "POSIXct" || className === "difftime") &&
    (isNumberObject(value) || value.type === "logical") &&
    storesNumbers(className, x, value) &&
    (!value.attributes.has("class") || sameClasses(x, value))
  );
}

function sameClasses(left: RVector, right: RVector): boolean {
  const classes = vectorClasses(right);
  return (
    vectorClasses(left)?.length === classes?.length &&
    vectorClasses(left)?.every((name, index) => name === classes?.[index]) === true
  );
}

type RealVector = RLogicalVector | RIntegerVector | RDoubleVector;

/** The elements of vectors of numbers one after another, without attributes. */
export function joinNumbers(values: readonly RealVector[]): RealVector {
  const length = values.reduce((total, value) => total + value.length, 0);
  const type = values.some((value) => value.type === "double")
    ? "double"
    : values.some((value) => value.type === "integer")
      ? "integer"
      : "logical";
  const Storage = { double: Float64Array, integer: Int32Array, logical: Uint8Array }[type];
  const numbers = new Storage(length);
  const missing = values.some((value) => value.missing) ? new Uint8Array(length) : undefined;
  let offset = 0;
  for (const value of values) {
    numbers.set(value.values, offset);
    if (value.missing !== undefined) missing?.set(value.missing, offset);
    offset += value.length;
  }
  return type === "double"
    ? doubleVector(numbers, missing)
    : type === "integer"
      ? integerVector(numbers, missing)
      : logicalVector(numbers, missing);
}

function isNumberObject(value: RValue | undefined): value is RIntegerVector | RDoubleVector {
  return (value?.type === "double" || value?.type === "integer") && value.s4 !== true;
}

/** NA without attributes, which each class converts to its own NA. */
function isPlainMissing(value: RLogicalVector | RIntegerVector | RDoubleVector): boolean {
  return (
    value.length > 0 &&
    value.attributes.size === 0 &&
    value.missing?.every((missing) => missing === 1) === true
  );
}

/**
 * The `[<-` method of a class whose elements are numbers: convert the value to the class of `x`,
 * then store its numbers. A value that already has the class needs no conversion call.
 */
export async function replaceInClass(
  invocation: BuiltinInvocation,
  className: NumberClass,
): Promise<RValue> {
  const argument = async (name: "x" | "value"): Promise<RValue> => {
    const promise = invocation.functionArgument(name);
    if (promise === undefined || promise.missing)
      throw new REvaluationError("NRE2103", `argument "${name}" is missing, with no default`);
    return invocation.force(promise);
  };
  const environment = invocation.functionEnvironment() ?? invocation.globalEnvironment();
  const convert = async (name: string, value: RValue, unit?: RValue): Promise<RValue> => {
    const promise = createForcedPromise(value, environment, VALUE_NAME);
    return invocation.invokeLazy(
      await baseCallable(name, invocation),
      unit === undefined
        ? [{ promise }]
        : [{ promise }, { name: "value", promise: createForcedPromise(unit, environment) }],
      {
        kind: "CallExpression",
        callee: { kind: "Identifier", name, span: SYNTHETIC_SPAN },
        arguments: [{ value: VALUE_NAME, span: SYNTHETIC_SPAN }],
        span: SYNTHETIC_SPAN,
      },
    );
  };
  let value = await argument("value");
  const classes = isVector(value) ? vectorClasses(value) : undefined;
  if (className === "difftime") {
    if (!isVector(value) || classes?.includes(className) !== true)
      return invocation.nextMethod("[<-");
    const x = await argument("x");
    const unit = ("attributes" in x && x.attributes?.get("units")) || R_NULL;
    if (!sameText(unit, value.attributes.get("units")))
      value = await convert("units<-", value, unit);
  } else {
    const length =
      value.type === "null"
        ? 0
        : isVector(value) || value.type === "pairlist"
          ? await objectLength(value, invocation)
          : 1;
    if (length === 0) return argument("x");
    if (classes?.[0] !== className) value = await convert(`as.${className}`, value);
    // These two methods ask the dispatched call for its generic.
    if (invocation.s3Generic === undefined)
      throw new REvaluationError("NRE2001", "object '.Generic' not found");
  }
  if (isVector(value)) value = withoutClasses(value);
  return invocation.nextMethod("[<-", undefined, undefined, new Map([["value", value]]));
}

function sameText(left: RValue, right: RValue | undefined): boolean {
  return (
    left.type === "character" &&
    right?.type === "character" &&
    left.length === 1 &&
    right.length === 1 &&
    left.values[0] === right.values[0]
  );
}

async function invokeSubscript(
  name: "[" | "[<-",
  operands: readonly Subscript[],
  last: { readonly name: string; readonly value: RValue } | undefined,
  invocation: BuiltinInvocation,
): Promise<RValue> {
  // A library function's own namespace, not its caller, finds the method.
  const environment = invocation.globalEnvironment();
  const arguments_: BuiltinCallArgument[] = operands.map((operand) => ({
    promise:
      operand === undefined
        ? createMissingPromise(environment, "")
        : createForcedPromise(operand, environment),
  }));
  if (last !== undefined)
    arguments_.push({ name: last.name, promise: createForcedPromise(last.value, environment) });
  return invocation.invokeLazy(await baseCallable(name, invocation), arguments_);
}

async function baseCallable(name: string, invocation: BuiltinInvocation): Promise<RValue> {
  const binding = invocation.baseEnvironment().bindings.get(name);
  const callable = binding === undefined ? undefined : await invocation.force(binding);
  if (callable?.type !== "closure" && callable?.type !== "builtin")
    throw new REvaluationError("NRE2001", `Object '${name}' not found.`);
  return callable;
}
