import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createParser, Utf8SourceMap } from "../src/index.js";
import type { NativRParser } from "../src/index.js";

let parser: NativRParser;

beforeAll(async () => {
  parser = await createParser({
    treeSitterRuntimeWasm: new URL("../assets/web-tree-sitter.wasm", import.meta.url),
    rGrammarWasm: new URL("../assets/tree-sitter-r.wasm", import.meta.url).href,
  });
});

afterAll(() => parser.dispose());

describe("Tree-sitter normalization", () => {
  it("preserves argument slots in a wide call", () => {
    const count = 20000;
    const source = `f(${Array.from({ length: count }, (_, index) => (index % 3 === 0 ? "" : `${index}L`)).join(",")})`;
    const result = parser.parse(source);
    expect(result.diagnostics).toEqual([]);
    const call = result.ast.body[0]!;
    expect(call.kind).toBe("CallExpression");
    if (call.kind !== "CallExpression") throw new Error("Expected owned call");
    expect(call.arguments).toHaveLength(count);
    for (let index = 0; index < count; index++)
      expect(call.arguments[index]!.value).toMatchObject(
        index % 3 === 0
          ? { kind: "UnsupportedExpression", feature: "missing argument" }
          : { kind: "IntegerLiteral", value: index },
      );
  });
  it("normalizes a long flat expression without using the JavaScript call stack", () => {
    const count = 20000;
    const result = parser.parse(Array.from({ length: count }, () => "17L").join("+"));
    expect(result.diagnostics).toEqual([]);
    let node = result.ast.body[0]!;
    let terms = 1;
    while (node.kind === "BinaryExpression") {
      expect(node.operator).toBe("+");
      expect(node.right.kind).toBe("IntegerLiteral");
      node = node.left;
      terms++;
    }
    expect(node.kind).toBe("IntegerLiteral");
    expect(terms).toBe(count);
  });
  it("normalizes scalar arithmetic with stable spans", () => {
    const result = parser.parse("1 + 1");
    expect(result.diagnostics).toEqual([]);
    expect(result.ast.body[0]).toMatchObject({
      kind: "BinaryExpression",
      operator: "+",
      span: {
        start: { offset: 0, line: 1, column: 1 },
        end: { offset: 5, line: 1, column: 6 },
      },
    });
  });

  it("normalizes the literal ellipsis after $ as a static member name", () => {
    const result = parser.parse("match.call(expand.dots = FALSE)$...");
    expect(result.diagnostics).toEqual([]);
    expect(result.ast.body[0]).toMatchObject({
      kind: "SubsetExpression",
      operator: "$",
      arguments: [{ value: { kind: "Identifier", name: "..." } }],
    });
  });

  it("normalizes imaginary literals without retaining grammar nodes", () => {
    expect(parser.parse("2.5i").ast.body[0]).toMatchObject({
      kind: "ComplexLiteral",
      imaginary: 2.5,
    });
  });

  it("preserves Unicode UTF-16 positions from the web parser", () => {
    const result = parser.parse('"é"\n1 + 1');
    expect(result.ast.body).toHaveLength(2);
    expect(result.ast.body[0]).toMatchObject({ kind: "StringLiteral", value: "é" });
    expect(result.ast.body[1]?.span.start).toEqual({ offset: 4, line: 2, column: 1 });
  });

  it("recovers explicit semicolon terminals with their enclosing parse-data parent", () => {
    const result = parser.parse("{ class(fn) <- NULL; print(fn) }");
    const records = result.ast.parseData ?? [];
    const semicolon = records.find((record) => record.terminal && record.text === ";");

    expect(semicolon).toMatchObject({
      type: ";",
      parentType: "braced_expression",
      span: {
        start: { offset: 19, line: 1, column: 20 },
        end: { offset: 20, line: 1, column: 21 },
      },
    });
    expect(records.find((record) => record.id === semicolon?.parent)).toMatchObject({
      type: "braced_expression",
      terminal: false,
    });
    expect(records.filter((record) => record.terminal && record.text === ";")).toHaveLength(1);
  });

  it("decodes R octal and short hexadecimal string escapes", () => {
    expect(parser.parse('"\\111\\12\\377\\1234"').ast.body[0]).toMatchObject({
      kind: "StringLiteral",
      bytes: [0x49, 0x0a, 0xff, 0x53, 0x34],
    });
    expect(parser.parse('"\\x4\\x41"').ast.body[0]).toMatchObject({
      kind: "StringLiteral",
      value: "\u0004A",
    });
  });

  it("maps byte-oriented parser offsets when a UTF-8 callback is used", () => {
    const mapper = new Utf8SourceMap('"é"\n');
    expect(mapper.positionAtByte(5)).toEqual({ offset: 4, line: 2, column: 1 });
  });

  it("normalizes named arguments, functions, and integer literals", () => {
    const result = parser.parse("f <- function(x = 2L) mean(c(x, 4), na.rm = TRUE)");
    expect(result.diagnostics).toEqual([]);
    expect(result.ast.body[0]).toMatchObject({
      kind: "AssignmentExpression",
      value: {
        kind: "FunctionExpression",
        parameters: [{ name: "x", defaultValue: { kind: "IntegerLiteral", value: 2 } }],
      },
    });
  });

  it("normalizes numbered ellipsis references as owned identifiers", () => {
    expect(parser.parse("missing(..2)").ast.body[0]).toMatchObject({
      kind: "CallExpression",
      arguments: [{ value: { kind: "Identifier", name: "..2" } }],
    });
  });

  it("preserves parentheses as an owned call for visibility semantics", () => {
    expect(parser.parse("(x <- 1)").ast.body[0]).toMatchObject({
      kind: "CallExpression",
      callee: { kind: "Identifier", name: "(" },
      arguments: [{ value: { kind: "AssignmentExpression" } }],
    });
  });

  it("decodes backtick-delimited identifiers into their R binding names", () => {
    expect(parser.parse("`+`(1, 2)").ast.body[0]).toMatchObject({
      kind: "CallExpression",
      callee: { kind: "Identifier", name: "+" },
    });
    expect(parser.parse("`a b` <- 1").ast.body[0]).toMatchObject({
      kind: "AssignmentExpression",
      target: { kind: "Identifier", name: "a b" },
    });
    expect(parser.parse("`a\\`b`").ast.body[0]).toMatchObject({
      kind: "Identifier",
      name: "a`b",
    });
    expect(parser.parse("list(`slot name` = 1)").ast.body[0]).toMatchObject({
      kind: "CallExpression",
      arguments: [{ name: "slot name", value: { kind: "DoubleLiteral", value: 1 } }],
    });
    expect(parser.parse("list(\"quoted name\" = 1, 'single' = 2)").ast.body[0]).toMatchObject({
      kind: "CallExpression",
      arguments: [
        { name: "quoted name", value: { kind: "DoubleLiteral", value: 1 } },
        { name: "single", value: { kind: "DoubleLiteral", value: 2 } },
      ],
    });
    expect(parser.parse("x %o% y").ast.body[0]).toMatchObject({
      kind: "CallExpression",
      callee: { kind: "Identifier", name: "%o%" },
      arguments: [
        { value: { kind: "Identifier", name: "x" } },
        { value: { kind: "Identifier", name: "y" } },
      ],
    });
    expect(parser.parse("x %% y").ast.body[0]).toMatchObject({
      kind: "BinaryExpression",
      operator: "%%",
    });
  });

  it("expands native pipes before evaluation while retaining the concrete tokens", () => {
    const parsed = parser.parse("x |> mean()");
    expect(parsed.ast.body[0]).toMatchObject({
      kind: "CallExpression",
      callee: { name: "mean" },
      arguments: [{ value: { kind: "Identifier", name: "x" } }],
      span: { start: { offset: 0 }, end: { offset: 11 } },
    });
    expect(parsed.ast.parseData?.some((item) => item.terminal && item.text === "|>")).toBe(true);
    expect(parser.parse("x |> f(a=`_`,b=_)").ast.body[0]).toMatchObject({
      arguments: [
        { name: "a", value: { name: "_" } },
        { name: "b", value: { name: "x" } },
      ],
    });
    expect(parser.parse("x |> _@slot$a[[1]]").ast.body[0]).toMatchObject({
      kind: "SubsetExpression",
      operator: "[[",
      target: { operator: "$", target: { operator: "@", target: { name: "x" } } },
    });
  });

  it("diagnoses misplaced native pipe placeholders without losing the next expression", () => {
    for (const invalid of [
      "_",
      "x |> f(_)",
      "x |> f(y=_,z=_)",
      "x |> f(y=g(_))",
      "x |> _()",
      "x |> _[[_]]",
      "x |> f()[1]",
      "x |> (f())",
      "x |> return()",
      "x |> `+`(1)",
    ]) {
      const parsed = parser.parse(invalid + "; 3L");
      expect(parsed.diagnostics, invalid).toMatchObject([{ code: "NRP1001", severity: "error" }]);
      expect(parsed.ast.body, invalid).toMatchObject([{ kind: "IntegerLiteral", value: 3 }]);
    }
  });

  it("retains parsed subset, magrittr and formula syntax as owned AST nodes", () => {
    expect(parser.parse("x[1]").ast.body[0]?.kind).toBe("SubsetExpression");
    expect(parser.parse("x %>% mean()").ast.body[0]).toMatchObject({
      kind: "PipeExpression",
      operator: "%>%",
    });
    expect(parser.parse("~ x").ast.body[0]?.kind).toBe("FormulaExpression");
  });

  it("preserves leading and trailing missing multidimensional subscripts", () => {
    const trailing = parser.parse("m[1, ]").ast.body[0];
    const leading = parser.parse("m[, 2]").ast.body[0];
    expect(trailing).toMatchObject({
      kind: "SubsetExpression",
      arguments: [
        { value: { kind: "DoubleLiteral", value: 1 } },
        { value: { kind: "UnsupportedExpression", feature: "missing argument" } },
      ],
    });
    expect(leading).toMatchObject({
      kind: "SubsetExpression",
      arguments: [
        { value: { kind: "UnsupportedExpression", feature: "missing argument" } },
        { value: { kind: "DoubleLiteral", value: 2 } },
      ],
    });
  });

  it("retains names on explicitly missing call arguments", () => {
    expect(parser.parse("f(x = )").ast.body[0]).toMatchObject({
      kind: "CallExpression",
      arguments: [
        {
          name: "x",
          value: { kind: "UnsupportedExpression", feature: "missing argument" },
        },
      ],
    });
  });

  it("normalizes every control-flow form into owned AST nodes", () => {
    expect(parser.parse("if (TRUE) 1 else 2").ast.body[0]?.kind).toBe("IfExpression");
    expect(parser.parse("for (x in 1:2) x").ast.body[0]?.kind).toBe("ForExpression");
    expect(parser.parse("while (FALSE) 1").ast.body[0]?.kind).toBe("WhileExpression");
    expect(parser.parse("repeat { break }").ast.body[0]).toMatchObject({
      kind: "RepeatExpression",
      body: { kind: "Block", body: [{ kind: "BreakExpression" }] },
    });
    expect(parser.parse("next").ast.body[0]?.kind).toBe("NextExpression");
    expect(parser.parse("return(1)").ast.body[0]?.kind).toBe("ReturnExpression");
    expect(parser.parse("return(marker, value, end)").ast.body[0]).toMatchObject({
      kind: "CallExpression",
      callee: { kind: "Identifier", name: "return" },
      arguments: [
        { value: { name: "marker" } },
        { value: { name: "value" } },
        { value: { name: "end" } },
      ],
    });
    expect(parser.parse("return(value = 1)").ast.body[0]).toMatchObject({
      kind: "CallExpression",
      arguments: [{ name: "value", value: { kind: "DoubleLiteral", value: 1 } }],
    });
  });

  it("preserves return argument tags, missing slots and surplus arguments", () => {
    expect(parser.parse("return(value=)").ast.body[0]).toMatchObject({
      kind: "CallExpression",
      arguments: [
        { name: "value", value: { kind: "UnsupportedExpression", feature: "missing argument" } },
      ],
    });
    expect(parser.parse("return(1,2)").ast.body[0]).toMatchObject({
      kind: "CallExpression",
      arguments: [
        { value: { kind: "DoubleLiteral", value: 1 } },
        { value: { kind: "DoubleLiteral", value: 2 } },
      ],
    });
  });

  it("normalizes direct subset replacement separately from ordinary assignment", () => {
    expect(parser.parse("x[1] <- 2").ast.body[0]).toMatchObject({
      kind: "ReplacementExpression",
      target: { kind: "SubsetExpression", operator: "[", target: { name: "x" } },
    });
    expect(parser.parse("x$name <- 2").ast.body[0]).toMatchObject({
      kind: "ReplacementExpression",
      target: { operator: "$" },
    });
    expect(parser.parse('attr(x, "tag") <- 2').ast.body[0]).toMatchObject({
      kind: "ReplacementExpression",
      target: {
        kind: "CallExpression",
        callee: { kind: "Identifier", name: "attr" },
        arguments: [
          { value: { kind: "Identifier", name: "x" } },
          { value: { kind: "StringLiteral", value: "tag" } },
        ],
      },
    });
  });

  it("normalizes rightward and non-local assignment targets", () => {
    expect(parser.parse("1 -> x").ast.body[0]).toMatchObject({
      kind: "AssignmentExpression",
      operator: "->",
      target: { kind: "Identifier", name: "x" },
      value: { kind: "DoubleLiteral", value: 1 },
    });
    expect(parser.parse("2 ->> x").ast.body[0]).toMatchObject({
      kind: "AssignmentExpression",
      operator: "->>",
      target: { kind: "Identifier", name: "x" },
    });
    expect(parser.parse("x[1] <<- 3").ast.body[0]).toMatchObject({
      kind: "ReplacementExpression",
      operator: "<<-",
      target: { kind: "SubsetExpression" },
    });
    expect(parser.parse("4 -> x[2]").ast.body[0]).toMatchObject({
      kind: "ReplacementExpression",
      operator: "->",
      target: { kind: "SubsetExpression" },
    });
    expect(parser.parse('c("a", "b") -> names(x)').ast.body[0]).toMatchObject({
      kind: "ReplacementExpression",
      operator: "->",
      target: { kind: "CallExpression" },
    });
  });

  it("normalizes quoted assignment names as direct bindings", () => {
    expect(parser.parse('"quoted name" <- 1').ast.body[0]).toMatchObject({
      kind: "AssignmentExpression",
      target: { kind: "Identifier", name: "quoted name" },
      value: { kind: "DoubleLiteral", value: 1 },
    });
    expect(parser.parse('2 -> "right name"').ast.body[0]).toMatchObject({
      kind: "AssignmentExpression",
      operator: "->",
      target: { kind: "Identifier", name: "right name" },
    });
  });

  it("canonicalizes character-literal call heads as symbols", () => {
    expect(parser.parse('"f<-"(x, value = 1)').ast.body[0]).toMatchObject({
      kind: "CallExpression",
      callee: { kind: "Identifier", name: "f<-" },
      arguments: [
        { value: { kind: "Identifier", name: "x" } },
        { name: "value", value: { kind: "DoubleLiteral", value: 1 } },
      ],
    });
  });

  it("returns structured syntax diagnostics", () => {
    const result = parser.parse("1 +");
    expect(result.diagnostics[0]).toMatchObject({
      severity: "error",
    });
    expect(result.diagnostics[0]?.code).toMatch(/^NRP100[12]$/u);
    expect(result.diagnostics[0]?.span).toBeDefined();
  });

  it("retains complete top-level expressions before a trailing syntax error", () => {
    const result = parser.parse("1; x +");
    expect(result.ast.body).toHaveLength(1);
    expect(result.ast.body[0]).toMatchObject({ kind: "DoubleLiteral", value: 1 });
    expect(result.diagnostics[0]).toMatchObject({
      code: "NRP1002",
      severity: "error",
    });
  });
});

describe("R character escapes", () => {
  it.each([
    ['"\\1\\12\\1017"', "\x01\nA7"],
    ['"\\x1z"', "\x01z"],
    ['"\\u41"', "A"],
    ['"\\u{41}"', "A"],
    ['"\\U{1f642}"', "🙂"],
    ['"\\uD834\\uDD1E"', "𝄞"],
    ['"\\`"', "`"],
    ['r"-(a\\n)-"', "a\\n"],
    ['R"[a\\q]"', "a\\q"],
  ])("decodes %s", (source, value) => {
    const result = parser.parse(source);
    expect(result.diagnostics).toEqual([]);
    expect(result.ast.body[0]).toMatchObject({ kind: "StringLiteral", value });
  });
  it("preserves byte escape payloads and backtick escapes", () => {
    expect(parser.parse('"\\xff"').ast.body[0]).toMatchObject({
      kind: "StringLiteral",
      bytes: [255],
      encoding: "unknown",
    });
    expect(parser.parse("`a\\n b`").ast.body[0]).toMatchObject({
      kind: "Identifier",
      name: "a\n b",
    });
  });
  it.each([
    '"\\400"',
    '"\\0"',
    '"\\u0000"',
    '"\\q"',
    '"\\x"',
    '"\\u{}"',
    '"\\U110000"',
    '"\\x41\\u42"',
    "`\\u41`",
    '"\\uD800"',
  ])("reports invalid or unsupported escape %s", (source) => {
    const result = parser.parse(source);
    expect(result.diagnostics.some((x) => x.severity === "error")).toBe(true);
    expect(result.ast.body).toEqual([]);
  });
});
