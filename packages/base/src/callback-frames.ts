import type { AstNode, CallArgument, CallExpressionNode, SourceSpan } from "@nativr/ast";
import {
  createEnvironment,
  createForcedPromise,
  embeddedValueAst,
  setBinding,
} from "@nativr/runtime";
import type {
  BuiltinCallArgument,
  BuiltinInvocation,
  RBinding,
  REnvironment,
  RValue,
} from "@nativr/runtime";

// Apply-family builtins evaluate FUN through the call GNU R's closures would evaluate, from a
// frame that binds the variables that call names. Callbacks then observe the same sys.call(),
// match.call(), substitute() and parent.frame() as under R's lapply(), apply() and friends.

const SPAN: SourceSpan = Object.freeze({
  start: Object.freeze({ offset: 0, line: 1, column: 1 }),
  end: Object.freeze({ offset: 0, line: 1, column: 1 }),
});

export function symbolNode(name: string): AstNode {
  return { kind: "Identifier", name, span: SPAN };
}

function integerNode(value: number): AstNode {
  return { kind: "IntegerLiteral", value, span: SPAN };
}

function argumentNode(value: AstNode, name?: string): CallArgument {
  return name === undefined || name === "" ? { value, span: SPAN } : { name, value, span: SPAN };
}

export function subset2Node(target: AstNode, index: AstNode): AstNode {
  return {
    kind: "SubsetExpression",
    operator: "[[",
    target,
    arguments: [argumentNode(index)],
    span: SPAN,
  };
}

/** newX[, i]: the column apply() passes to FUN. */
export const APPLY_SLICE_EXPRESSION: AstNode = {
  kind: "SubsetExpression",
  operator: "[",
  target: symbolNode("newX"),
  arguments: [
    argumentNode({ kind: "UnsupportedExpression", feature: "missing argument", span: SPAN }),
    argumentNode(symbolNode("i")),
  ],
  span: SPAN,
};

/** X[[i]]: the element lapply() and vapply() pass to FUN. */
export const APPLY_ITEM_EXPRESSION: AstNode = subset2Node(symbolNode("X"), symbolNode("i"));

const DOTS = symbolNode("...");

export function callNode(callee: AstNode, arguments_: readonly CallArgument[]): CallExpressionNode {
  return { kind: "CallExpression", callee, arguments: arguments_, span: SPAN };
}

/** FUN(X[[i]], ...) */
export const APPLY_ITEM_CALL = callNode(symbolNode("FUN"), [
  argumentNode(APPLY_ITEM_EXPRESSION),
  argumentNode(DOTS),
]);

/** FUN(newX[, i], ...) */
export const APPLY_SLICE_CALL = callNode(symbolNode("FUN"), [
  argumentNode(APPLY_SLICE_EXPRESSION),
  argumentNode(DOTS),
]);

/** FUN(X, Y, ...) */
export const OUTER_CALL = callNode(symbolNode("FUN"), [
  argumentNode(symbolNode("X")),
  argumentNode(symbolNode("Y")),
  argumentNode(DOTS),
]);

const REDUCE_ITEM = subset2Node(symbolNode("x"), symbolNode("i"));
/** f(init, x[[i]]) */
export const REDUCE_LEFT_CALL = callNode(symbolNode("f"), [
  argumentNode(symbolNode("init")),
  argumentNode(REDUCE_ITEM),
]);
/** f(x[[i]], init) */
export const REDUCE_RIGHT_CALL = callNode(symbolNode("f"), [
  argumentNode(REDUCE_ITEM),
  argumentNode(symbolNode("init")),
]);
export const REDUCE_ITEM_EXPRESSION = REDUCE_ITEM;

/** A callback frame enclosed by the base namespace, as GNU R's base closure frames are. */
export function callbackFrame(
  invocation: BuiltinInvocation,
  bindings: readonly (readonly [string, RBinding | undefined])[],
  dots?: readonly BuiltinCallArgument[],
): REnvironment {
  const environment = createEnvironment(
    invocation.namespaceEnvironment("base") ?? invocation.baseEnvironment(),
  );
  for (const [name, value] of bindings) {
    if (value !== undefined) setBinding(environment, name, value);
  }
  if (dots !== undefined) setBinding(environment, "...", { type: "dots", arguments: dots });
  return environment;
}

/** An already evaluated argument whose promise records the expression R's call would supply. */
export function framedArgument(
  frame: REnvironment,
  value: RValue,
  expression: AstNode | null,
  name?: string,
): BuiltinCallArgument {
  const promise = createForcedPromise(value, frame, expression);
  return name === undefined || name === "" ? { promise } : { name, promise };
}

/** dots[[k]][[i]] with literal indices, as the call mapply() builds for each element. */
export function mapplyItemExpression(input: number, index: number): AstNode {
  return subset2Node(
    subset2Node(symbolNode("dots"), integerNode(input + 1)),
    integerNode(index + 1),
  );
}

/** The function value as a call head, displayed the way deparse() shows an embedded closure. */
export function embeddedCallee(value: RValue): AstNode {
  let display: AstNode | undefined;
  return {
    kind: "ConstantExpression",
    value,
    span: SPAN,
    get display(): AstNode {
      display ??= embeddedValueAst(value);
      return display.kind === "ConstantExpression" ? display.display : display;
    },
  };
}

export function constantArgument(value: RValue, name?: string): CallArgument {
  return argumentNode(embeddedCallee(value), name);
}

export { argumentNode };
