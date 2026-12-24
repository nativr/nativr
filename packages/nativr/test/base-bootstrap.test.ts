import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

import {
  baseBuiltinBindings,
  baseBuiltins,
  initializeBaseEnvironment,
  jsReferenceOperators,
} from "@nativr/base";
import { baseClosureSource as source } from "@nativr/base/core-packages";
import { createParser } from "@nativr/parser";
import type { NativRParser } from "@nativr/parser";
import type { PureRPackageBundle } from "@nativr/protocol";
import { DEFAULT_RUNTIME_LIMITS, Evaluator } from "@nativr/runtime";
import { afterAll, beforeAll, expect, it } from "vitest";

import { BASE_CLOSURE_NAMES, compileBaseClosures, closurePackages } from "../src/base-bootstrap.js";
import { createR } from "../src/index.js";
import { compilePureRPackages } from "../src/pure-r-package.js";

const assets = {
  treeSitterRuntimeWasm: new URL("../../parser/assets/web-tree-sitter.wasm", import.meta.url),
  rGrammarWasm: new URL("../../parser/assets/tree-sitter-r.wasm", import.meta.url),
};

let parser: NativRParser;
beforeAll(async () => {
  expect(createHash("sha256").update(source.replaceAll("\r\n", "\n")).digest("hex")).toBe(
    "c5c557b7512f2be34195168f2f11400e23c32fa2105e08ef6a8e1162bb20f84b",
  );
  parser = await createParser(assets);
});
afterAll(() => parser?.dispose());

function parse(text: string) {
  const result = parser.parse(text);
  const error = result.diagnostics.find((item) => item.severity === "error");
  if (error) throw new Error(error.message);
  return result.ast;
}

const consumer = {
  description: "Package: nrconsumer\nVersion: 1.0\n",
  namespace:
    "importFrom(base,identity,force,Negate,Filter,Find,Position)\nexport(probe,opposite,select)",
  rSources: [
    {
      path: "R/probe.R",
      source:
        'probe <- function(x) identity(force(x))\nopposite <- function(f) Negate(f)\nselect <- function(x) { p <- function(z) z > 1; c(Filter(p,x), Find("p",x), Position("p",x,TRUE)) }',
    },
  ],
};

function makeEvaluator(
  packages: PureRPackageBundle[] = [consumer],
  maxSteps = DEFAULT_RUNTIME_LIMITS.maxSteps,
  initialize = initializeBaseEnvironment,
) {
  return new Evaluator(jsReferenceOperators, baseBuiltins, {
    limits: { ...DEFAULT_RUNTIME_LIMITS, maxSteps },
    parseSource: parse,
    builtinBindings: baseBuiltinBindings,
    packages: compilePureRPackages(packages, parse, DEFAULT_RUNTIME_LIMITS),
    initializeBaseEnvironment: initialize,
    baseClosures: compileBaseClosures(parse, source),
  });
}

async function session(packages?: PureRPackageBundle[]) {
  const evaluator = makeEvaluator(packages);
  await evaluator.initialize();
  return {
    run: (code: string) => evaluator.evaluate(parse(code)),
    reset: () => evaluator.reset(),
    dispose: () => evaluator.dispose(),
  };
}

it("runs ordinary, qualified and imported calls", async () => {
  const runtime = await session();
  try {
    for (const code of [
      "identity(3)",
      "base::force(3)",
      "nrconsumer::probe(3)",
      "identity <- force <- function(x) 0; nrconsumer::probe(3)",
    ]) {
      const { value } = await runtime.run(code);
      expect(value.type === "double" && value.values[0]).toBe(3);
    }
  } finally {
    await runtime.dispose();
  }
});

it("creates fresh closures on reset and across sessions", async () => {
  const a = await session();
  const b = await session();
  try {
    const original = (await a.run("identity")).value;
    expect(original.type).toBe("closure");
    expect((await b.run("identity")).value).not.toBe(original);
    await a.reset();
    const after = (await a.run("base::identity")).value;
    expect(after.type).toBe("closure");
    expect(after).not.toBe(original);
    expect((await a.run("identity")).value).toBe(after);
  } finally {
    await a.dispose();
    await b.dispose();
  }
});

it("rejects partial, repeated or executable declarations before publication", () => {
  for (const text of [
    "identity <- function(x) x",
    "",
    source.replace("force", "identity"),
    source + "stop('ran')",
    source.replace("function(x) x", "stop('ran')"),
    source.replace("identity", "unknown"),
    source.replace("<-", "<<-"),
  ]) {
    expect(() => compileBaseClosures(parse, text)).toThrow(
      /Invalid base-functional-v1 declaration/u,
    );
  }
});

const archive = process.env.NATIVR_BOOTSTRAP_NUMDERIV;
it.runIf(archive)(
  "runs the pinned numDeriv gradient through the public runtime",
  async () => {
    if (!archive) throw new Error("Expected numDeriv archive");
    const { packPackage } = await import("@nativr/package-tools");
    expect(
      createHash("sha256")
        .update(await readFile(archive))
        .digest("hex"),
    ).toBe("d8c4d19ff9aeb31b0c628bd4a16378e51c1c9a3813b525469a31fe89af00b345");
    const artifact = await packPackage(archive);
    expect(artifact.integrity.value).toBe(
      "0a5bac977e0b258bc22dedf41adc2c48a0eaa8e197f48dfefede7ad0f3981e45",
    );
    const runtime = await createR({
      execution: "inline",
      assets,
      runtimeProfile: "package-test",
      packages: [artifact.bundle],
    });
    try {
      for (const [fn, expected] of [
        ["identity", 1],
        ["function(x) force(x)^2", 6],
        ["function(x) if (Negate(is.na)(x)) x^3 else 0", 27],
        ["function(x) Find(is.finite, list(NA_real_, x^2))", 6],
        ["function(x) sum(Filter(is.finite, c(NA_real_, x, x^2)))", 7],
      ] as const) {
        expect(await runtime.eval(`numDeriv::grad(${fn}, 3)`)).toBeCloseTo(expected, 6);
      }
    } finally {
      await runtime.dispose();
    }
  },
  30000,
);

it.each(["identity", "force"])(
  "preserves promise semantics and reflection for %s",
  async (name) => {
    const runtime = await session();
    try {
      const { run } = runtime;
      expect((await run(`typeof(${name})`)).value).toMatchObject({
        type: "character",
        values: ["closure"],
      });
      expect((await run(`names(formals(${name}))`)).value).toMatchObject({
        type: "character",
        values: ["x"],
      });
      expect((await run(`base::${name}(invisible(1))`)).visible).toBe(false);
      const { value } = await run(`
      n <- 0
      f <- function(x = {n <<- n + 1; structure(42, class="sample")}, unused = stop("forced")) {
        ${name}(x)
        ${name}(x)
      }
      result <- f()
      n == 1 && identical(result, structure(42, class="sample"))
    `);
      expect(value.type === "logical" && value.values[0]).toBe(1);
      await expect(run(`${name}()`)).rejects.toMatchObject({
        code: "NRE2006",
        message: 'argument "x" is missing, with no default',
      });
    } finally {
      await runtime.dispose();
    }
  },
);

it.each(["interrupt", "limit"])("discards staged closures on %s", async (mode) => {
  // Every definition takes a step of its own budget.
  let base: Parameters<typeof initializeBaseEnvironment>[0] | undefined;
  const evaluator = makeEvaluator([], mode === "limit" ? 0 : 1000, (environment, state) => {
    base = environment;
    initializeBaseEnvironment(environment, state);
  });
  try {
    const staging = evaluator.initialize();
    if (mode === "interrupt") evaluator.interrupt();
    await expect(staging).rejects.toMatchObject({
      code: mode === "interrupt" ? "NRL4005" : "NRL4001",
    });
    expect(base?.bindings.has("is.function")).toBe(true);
    for (const name of BASE_CLOSURE_NAMES) expect(base?.bindings.has(name)).toBe(false);
    if (mode === "interrupt") {
      await evaluator.initialize();
      expect((await evaluator.evaluate(parse("base::identity"))).value.type).toBe("closure");
    }
  } finally {
    await evaluator.dispose();
  }
});

it("selects the bundled base definitions through the shared host", async () => {
  const runtime = await createR({ execution: "inline", assets, packages: [consumer] });
  try {
    expect(await runtime.eval('local({ p <- function(x) x > 1; base::Negate("p")(2) })')).toBe(
      false,
    );
    expect(await runtime.eval("typeof(base::force)")).toBe("closure");
    await expect(
      runtime.eval("Filter <- Find <- Position <- stop; nrconsumer::select(1:4)"),
    ).resolves.toEqual([2, 3, 4, 2, 4]);
    expect(await runtime.eval("identity <- force <- function(x) 0; nrconsumer::probe(3)")).toBe(3);
    await runtime.reset();
    expect((await runtime.evalDetailed("identity(invisible(3))")).visible).toBe(false);
  } finally {
    await runtime.dispose();
  }
}, 30000);

it.each(["identity", "force"])(
  "preserves S3 dispatch and the failing call for %s",
  async (name) => {
    const runtime = await session();
    try {
      const { value } = await runtime.run(`
      g <- function(x) UseMethod("g")
      g.marked <- function(x) 42
      g(${name}(structure(1, class="marked")))
    `);
      expect(value.type === "double" && value.values[0]).toBe(42);
      expect(
        (await runtime.run(`tryCatch(${name}(), error=function(e) deparse(conditionCall(e)))`))
          .value,
      ).toMatchObject({ type: "character", values: [name + "()"] });
    } finally {
      await runtime.dispose();
    }
  },
);

it("resolves named predicates in the caller and retains the original function", async () => {
  const runtime = await session();
  try {
    const { value } = await runtime.run(`
      make <- function() {
        positive <- function(x, cutoff = 0) x > cutoff
        result <- base::Negate("positive")
        positive <- function(...) stop("late lookup")
        result
      }
      opposite <- make()
      identical(opposite(c(a=-1,b=2,c=NA), cutoff=1), c(a=TRUE,b=FALSE,c=NA)) &&
        identical(parent.env(environment(opposite)), .BaseNamespaceEnv) &&
        identical(names(formals(opposite)), "...")
    `);
    expect(value.type === "logical" && value.values[0]).toBe(1);
    await expect(runtime.run('Negate(stop("forced"))')).rejects.toThrow("forced");
    await expect(runtime.run("Negate(1)")).rejects.toThrow(
      "'1' is not a function, character or symbol",
    );
  } finally {
    await runtime.dispose();
  }
});

it("forwards dots through a package import and forces the predicate once", async () => {
  const runtime = await session();
  try {
    const { value } = await runtime.run(`
      n <- 0
      Negate <- function(...) stop("shadowed")
      pred <- nrconsumer::opposite({n <- n + 1; function(x, ignored) x})
      n == 1 && pred(FALSE, stop("unused")) && !pred(TRUE, stop("unused")) && n == 1
    `);
    expect(value.type === "logical" && value.values[0]).toBe(1);
  } finally {
    await runtime.dispose();
  }
});

it("preserves predicate lookup failures and masking", async () => {
  const runtime = await session();
  try {
    const { value } = await runtime.run(`
      pred <- function(x) x > 0
      make <- function() {
        pred <- 1
        Negate("pred")
      }
      err <- tryCatch(Negate("unknown_predicate"), error=identity)
      identical(conditionCall(err), quote(get(as.character(FUN), mode="function", envir=envir))) &&
        identical(conditionMessage(err), "object 'unknown_predicate' of mode 'function' was not found") &&
        identical(make()(c(-1,1)), c(TRUE,FALSE))
    `);
    expect(value.type === "logical" && value.values[0]).toBe(1);
  } finally {
    await runtime.dispose();
  }
});

it("rejects a core declaration that would overwrite a primitive", () => {
  const definitions = compileBaseClosures(parse, source);
  const literal = definitions.get("identity");
  if (!literal) throw new Error("missing identity literal");
  definitions.set("sum", literal);
  expect(
    () => new Evaluator(jsReferenceOperators, baseBuiltins, { baseClosures: definitions }),
  ).toThrow("Core binding 'base::sum' is not uniquely registered.");
});

it("publishes each closure exactly once to namespace and capability consumers", async () => {
  const runtime = await createR({ execution: "inline", assets });
  try {
    const manifest = await runtime.capabilities();
    for (const name of BASE_CLOSURE_NAMES) {
      if (name.startsWith(".")) continue;
      const owner = closurePackages.get(name) ?? "base";
      const base = manifest.packages.find((item) => item.name === owner);
      expect(base?.functions.filter((item) => item.name === name)).toHaveLength(1);
      expect(await runtime.eval(`sum(getNamespaceExports("${owner}") == "${name}")`)).toBe(1);
      expect(
        await runtime.eval(
          `identical(\`${name}\`, ${owner}::\`${name}\`) && identical(environment(\`${name}\`), asNamespace("${owner}"))`,
        ),
      ).toBe(true);
    }
    expect(await runtime.eval("f <- Negate(is.na); f(c(NA,1))")).toEqual([false, true]);
  } finally {
    await runtime.dispose();
  }
}, 30000);
