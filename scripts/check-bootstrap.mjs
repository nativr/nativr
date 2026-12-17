// Exercise the bundled R standard library without starting a server. The adapter
// only translates Worker transport. The Worker entry and its imports run unchanged.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { installBundledWorker } from "./lib/bundled-worker.mjs";

const dist = path.resolve(process.argv[2] ?? "packages/nativr/dist");
const cases = JSON.parse(
  await readFile(new URL("../conformance/cases/foundation.json", import.meta.url), "utf8"),
).filter(({ id }) => id.startsWith("base-closure-") || id === "function-lookup-unknown-predicate");
assert.ok(cases.length, "Missing base closure cases");
const diagnostics = JSON.parse(
  await readFile(new URL("../conformance/cases/bundled-diagnostics.json", import.meta.url), "utf8"),
);
const assets = await installBundledWorker(dist);
const { createR } = await import(pathToFileURL(path.join(dist, "index.js")).href);
const closures = ["identity", "force", "Negate", "Filter", "Find", "Position", "loadNamespace"];
for (const execution of ["inline", "worker"]) {
  const runtime = await createR({ execution, assets });
  try {
    for (const item of cases) {
      const label = execution + " " + item.id;
      const result = await runtime.evalDetailed(item.code);
      assert.deepEqual(result.value, item.expected, label);
      assert.equal(result.visible, item.expectedVisible ?? true, label);
      assert.deepEqual(result.warnings, [], label);
      await runtime.eval(closures.join(" <- ") + " <- NULL");
      await runtime.reset();
      assert.equal(
        await runtime.eval(closures.map((name) => `is.function(${name})`).join(" && ")),
        true,
        label,
      );
    }
    console.log(execution, cases.length, "bootstrap cases passed");
  } finally {
    await runtime.dispose();
  }

  // Check the final distributed code. Source-level tests do not exercise property mangling.
  const session = await createR({ execution, assets, packages: diagnostics.packages });
  try {
    for (const { id, code, expectedError } of diagnostics.cases) {
      await assert.rejects(session.eval(code), expectedError, execution + " " + id);
    }
    console.log(execution, diagnostics.cases.length, "bundled diagnostic cases passed");
  } finally {
    await session.dispose();
  }
}
