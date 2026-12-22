import type { AstNode, ParseWorkCallbacks, SourceSpan, SubsetExpressionNode } from "./index.js";

export class PipeSyntaxError extends Error {
  constructor(
    message: string,
    readonly span: SourceSpan,
    line = span.start.line,
    column = span.start.column,
  ) {
    super(`${message} (<input>:${line}:${column})`);
  }
}

// Special syntax heads rejected by the GNU R 4.6.1 parser when inserting a first argument.
const specialHeads = new Set([
  "if",
  "for",
  "while",
  "repeat",
  "function",
  "break",
  "next",
  "return",
  "(",
  "{",
  "[",
  "[[",
  "$",
  "@",
  "::",
  ":::",
  "+",
  "-",
  "*",
  "/",
  "^",
  "%%",
  "%/%",
  "%*%",
  ":",
  "~",
  "!",
  "&",
  "&&",
  "|",
  "||",
  "==",
  "!=",
  "<",
  "<=",
  ">",
  ">=",
  "<-",
  "<<-",
  "=",
  "?",
  "|>",
]);

/** Rewrite before quotation and argument matching, without forcing the left operand.
 * The parser identifies bare placeholders by token identity so a quoted underscore stays a symbol.
 */
export function expandNativePipe(
  left: AstNode,
  right: AstNode,
  span: SourceSpan,
  placeholders?: Set<AstNode>,
  work?: ParseWorkCallbacks,
): AstNode {
  const marker = (value: AstNode) =>
    placeholders?.has(value) ?? (value.kind === "Identifier" && value.name === "_");
  const fail = (message: string): never => {
    throw new PipeSyntaxError(message, right.span);
  };
  const repeated = "pipe placeholder may only appear once";
  if (right.kind === "SubsetExpression") {
    const chain: SubsetExpressionNode[] = [];
    let target: AstNode = right;
    while (target.kind === "SubsetExpression") {
      work?.checkpoint();
      work?.allocate(2);
      chain.push(target);
      target = target.target;
    }
    if (!marker(target))
      return fail(`function '${right.operator}' not supported in RHS call of a pipe`);
    placeholders?.delete(target);
    // Rebuild from the innermost extractor. Never mutate a shared syntax node.
    let result = left;
    for (let i = chain.length - 1; i >= 0; i--) {
      const node = chain[i]!;
      for (const argument of node.arguments) {
        work?.checkpoint();
        if (marker(argument.value)) return fail(repeated);
      }
      result = { ...node, target: result, span: { start: left.span.start, end: node.span.end } };
    }
    return result;
  }
  if (right.kind === "ReturnExpression")
    return fail("function 'return' not supported in RHS call of a pipe");
  if (right.kind !== "CallExpression")
    return fail("The pipe operator requires a function call as RHS");
  let head = right.callee;
  while (head.kind === "SubsetExpression") {
    work?.checkpoint();
    head = head.target;
  }
  if (marker(head)) return fail("pipe placeholder cannot be used in the RHS function");
  let index = -1;
  for (let i = 0; i < right.arguments.length; i++) {
    work?.checkpoint();
    const arg = right.arguments[i]!;
    if (!marker(arg.value)) continue;
    if (index >= 0) return fail(repeated);
    if (arg.name === undefined)
      return fail("pipe placeholder can only be used as a named argument");
    index = i;
  }
  work?.allocate(right.arguments.length + 1);
  if (index >= 0) {
    const args = right.arguments.slice();
    const arg = args[index]!;
    placeholders?.delete(arg.value);
    args[index] = { ...arg, value: left };
    return { ...right, arguments: args, span };
  }
  if (right.callee.kind === "Identifier" && specialHeads.has(right.callee.name))
    return fail(`function '${right.callee.name}' not supported in RHS call of a pipe`);
  return { ...right, arguments: [{ value: left, span: left.span }, ...right.arguments], span };
}
