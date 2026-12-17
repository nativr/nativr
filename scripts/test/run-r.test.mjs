import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { packPackage } from "../../packages/package-tools/dist/index.js";

const execute = promisify(execFile);
const runner = fileURLToPath(new URL("../run-r.mjs", import.meta.url));
const example = fileURLToPath(new URL("../../examples/r-scripts/", import.meta.url));
const source = path.join(example, "thresholds");
const run = (...args) =>
  execute(process.execPath, [runner, ...args], { cwd: example, timeout: 45000 });

test("loads a local package and keeps closures and visibility across files", async () => {
  const result = await run("--package", "thresholds", "setup.R", "report.R");
  assert.match(result.stdout, /^\[1\]\s+4\s+10\s*$/u);
  assert.equal(result.stderr, "");
});

test("verifies JSON packages and stops before evaluating a tampered bundle", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "nativr-run-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const artifact = await packPackage(source);
  const file = path.join(dir, "artifact.json");
  await writeFile(file, JSON.stringify(artifact));
  assert.match(
    (await run("--package", file, "setup.R", "report.R")).stdout,
    /^\[1\]\s+4\s+10\s*$/u,
  );
  const invalid = JSON.parse(JSON.stringify(artifact));
  invalid.bundle.rSources[0].source = 'stop("tampered")';
  await writeFile(file, JSON.stringify(invalid));
  await assert.rejects(run("--package", file, "setup.R"), {
    code: 1,
    stderr: /failed integrity verification/u,
  });
});

test("reports the failing file and rejects an incomplete final assignment", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "nativr-syntax-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, "broken.R");
  await writeFile(file, "unfinished <-\n");
  await assert.rejects(run(file, "report.R"), { code: 1, stderr: /broken\.R:EOF: NRP1001/u });
});
