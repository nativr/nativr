import { afterAll, beforeAll, expect, it } from "vitest";
import { createR, type NativRSession } from "../src/index.js";
const assets = {
  treeSitterRuntimeWasm: new URL("../../parser/assets/web-tree-sitter.wasm", import.meta.url),
  rGrammarWasm: new URL("../../parser/assets/tree-sitter-r.wasm", import.meta.url),
};
let runtime: NativRSession;
beforeAll(async () => {
  // Default limits on purpose: work per written element exceeds the evaluation step limit.
  runtime = await createR({ execution: "inline", assets });
});
afterAll(async () => runtime.dispose());

// GNU R 4.6.1 black-box observations.
it.each([
  ['for (i in 1:200) d[["x"]][i] <- i; sum(d[["x"]])', 20100],
  ["for (i in 1:200) d$x[i] <- i; sum(d$x)", 20100],
  ['for (i in 1:200) d["x"][[1]][i] <- i; sum(d$x)', 20100],
  ['for (i in 1:200) names(d[["x"]])[1] <- "a"; length(d$x)', 2000],
])("writes a long column of a classed container in a loop: %s", async (code, expected) => {
  for (const container of [
    "structure(list(x = numeric(2000)), class = 'unmethodical')",
    "data.frame(x = numeric(2000))",
  ]) {
    const result = await runtime.eval(`local({ d <- ${container}; ${code} })`);
    expect(result).toBe(expected);
  }
});

it.each(['d[["x"]][1] <- 5', "d$x[1] <- 5", 'd["x"][1, 1] <- 5', 'names(d[["x"]]) <- NULL'])(
  "writes back one very long column: %s",
  async (code) => {
    const result = await runtime.eval(
      `local({ d <- data.frame(x = numeric(150000)); ${code}; length(d$x) })`,
    );
    expect(result).toBe(150000);
  },
);

it("still shows the written value to a method that asks for it", async () => {
  const result = await runtime.eval(`local({
    \`[[<-.shown\` <- function(x, i, value) structure(list(), call = deparse(sys.call()))
    d <- structure(list(a = 1:2), class = "shown")
    d[["a"]][2] <- 9L
    attr(d, "call")
  })`);
  expect(result).toBe('`[[<-.shown`(`*tmp*`, "a", value = c(1L, 9L))');
});
