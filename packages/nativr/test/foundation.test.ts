import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { FoundationCase } from "../../../scripts/lib/conformance-values.mjs";
import { compareResult } from "../../../scripts/lib/conformance-values.mjs";
import { createR, isNA } from "../src/index.js";

// Exercise the same fixtures against the source modules and the published bundle.
// The session is reset between programs, just as it is in run-conformance.mjs.
const cases = JSON.parse(
  await readFile(new URL("../../../conformance/cases/foundation.json", import.meta.url), "utf8"),
) as FoundationCase[];
let runtime: Awaited<ReturnType<typeof createR>>;
beforeAll(async () => {
  // Unit tests run before the package build copies the pinned module into src/assets.
  const elementary = await readFile(
    new URL("../../../.tmp/elementary/elementary.wasm", import.meta.url),
  );
  runtime = await createR({
    execution: "inline",
    assets: {
      treeSitterRuntimeWasm: new URL("../../parser/assets/web-tree-sitter.wasm", import.meta.url),
      rGrammarWasm: new URL("../../parser/assets/tree-sitter-r.wasm", import.meta.url),
      elementaryWasm: new URL(`data:application/wasm;base64,${elementary.toString("base64")}`),
    },
  });
});
afterAll(async () => runtime?.dispose());

it.each(cases)("$id", async (entry) => {
  await runtime.reset();
  const evaluation = runtime.evalDetailed(entry.code);
  if (entry.expectedError) {
    const { code, messageIncludes } = entry.expectedError;
    await expect(evaluation).rejects.toMatchObject({ code });
    if (messageIncludes !== undefined) await expect(evaluation).rejects.toThrow(messageIncludes);
    return;
  }
  const comparison = compareResult(entry, await evaluation, isNA);
  expect(comparison.mismatch, JSON.stringify(comparison)).toBe(false);
});
