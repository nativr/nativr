import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { createR } from "../../packages/nativr/dist/index.js";
import { DEFAULT_PACKAGE_PACK_LIMITS } from "../../packages/package-tools/dist/index.js";
import { readPackageSource } from "../../packages/package-tools/dist/source.js";
import { installBundledWorker } from "../lib/bundled-worker.mjs";
import { probePackageTests } from "../lib/corpus-tests.mjs";
import { verifyArchive } from "../lib/package-evidence.mjs";
import { preparePackageDirectory, selectTestFixtures } from "../lib/package-fixtures.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const assets = await installBundledWorker(path.join(root, "packages/nativr/dist"));
const bytes = Uint8Array.of(0, 255, 128, 13, 10, 0);
const files = [
  { path: "tests/nested/sub/data.bin", data: bytes },
  { path: "tests/nested/sub/empty", data: new Uint8Array() },
  { path: "tests/check.R", data: Buffer.from("\uFEFFx <- 1\r\n") },
  { path: "tests/check.Rout.save", data: bytes },
  { path: "R/internal.R", data: bytes },
];

for (const execution of ["inline", "worker"]) {
  test(`package fixtures preserve binary, BOM, CRLF and empty files in ${execution}`, async (t) => {
    const runtime = await createR({ execution, assets, timeoutMs: 60000 });
    t.after(() => runtime.dispose());
    const selected = selectTestFixtures(files);
    assert.deepEqual(
      selected.map((file) => file.path),
      ["nested/sub/data.bin", "nested/sub/empty", "check.R"],
    );
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) await runtime.reset();
      await preparePackageDirectory(runtime, selected);
      assert.equal(
        await runtime.eval(`length(ls(all.names=TRUE)) == 0L &&
        !file.exists("check.Rout.save") && !file.exists("R/internal.R") &&
        file.size("nested/sub/empty") == 0 &&
        identical(readBin("nested/sub/data.bin", "raw", 20L), as.raw(c(0,255,128,13,10,0)))`),
        true,
      );
      await runtime.eval('writeLines("changed", "nested/sub/data.bin"); private <- TRUE');
    }
  });
}

test("fixture validation rejects paths and collisions before changing the session", async () => {
  const runtime = { eval: () => assert.fail("unexpected session mutation") };
  const good = { path: "data", data: bytes };
  for (const invalid of ["/x", "../x", "C:/x", "a\\b", "a//b", "data", "data/x", "NUL", "a/./b"]) {
    await assert.rejects(
      preparePackageDirectory(runtime, [good, { path: invalid, data: bytes }]),
      /fixture/iu,
    );
  }
  await assert.rejects(
    preparePackageDirectory(runtime, [{ path: "data/x", data: bytes }, good]),
    /fixture/iu,
  );
});

test("a mismatched read-back rejects the fixture", async () => {
  const runtime = {
    eval: async () => null,
    call: async (name) =>
      name === "readBin" ? { __nativr__: "raw", bytes: Uint8Array.of(0) } : null,
  };
  await assert.rejects(
    preparePackageDirectory(runtime, [{ path: "data.bin", data: bytes }]),
    /byte verification/,
  );
});

const archives = process.env.NATIVR_PROJECT_ARCHIVES;
test(
  "pinned rprojroot VCS ZIP fixtures mount unmodified in a Worker",
  { skip: !archives },
  async (t) => {
    const corpus = JSON.parse(
      await readFile(path.join(root, "compatibility/package-corpus.json"), "utf8"),
    );
    const pin = corpus.packages.find(
      (entry) => entry.package === "rprojroot" && entry.partition === "regression",
    );
    const archive = path.join(archives, pin.package + "_" + pin.version + ".tar.gz");
    verifyArchive(await readFile(archive), pin);
    const fixtures = selectTestFixtures(
      await readPackageSource(archive, DEFAULT_PACKAGE_PACK_LIMITS),
    );
    const runtime = await createR({ assets, runtimeProfile: "package-test", timeoutMs: 60000 });
    t.after(() => runtime.dispose());
    await preparePackageDirectory(runtime, fixtures);
    for (const name of ["git", "svn"]) {
      const file = "testthat/vcs/" + name + ".zip";
      const original = fixtures.find((fixture) => fixture.path === file);
      assert.ok(original);
      const result = await runtime.call("readBin", file, "raw", original.data.byteLength + 1);
      assert.deepEqual(Buffer.from(result.bytes), Buffer.from(original.data));
    }
  },
);

async function probe(t, contents) {
  const source = await mkdtemp(path.join(tmpdir(), "nativr-fixtures-"));
  t.after(() => rm(source, { recursive: true, force: true }));
  await writeFile(path.join(source, "DESCRIPTION"), "Package: fixture\nVersion: 1.0\n");
  await mkdir(path.join(source, "tests", "nested"), { recursive: true });
  for (const [name, content] of Object.entries(contents))
    await writeFile(path.join(source, "tests", name), content);
  const runtime = await createR({ assets, runtimeProfile: "package-test", timeoutMs: 60000 });
  t.after(() => runtime.dispose());
  return probePackageTests(runtime, source, {
    expectedPackage: { name: "fixture", version: "1.0" },
  });
}

test("corpus test scripts get fresh fixtures and separate saved-output diagnostics", async (t) => {
  const report = await probe(t, {
    "nested/ignored.R": 'stop("must not run")',
    "nested/file.bin": bytes,
    "one.R": 'x <- TRUE\nwriteBin(as.raw(1), "nested/file.bin")\ncat("hello\\n")',
    "one.Rout.save": "hello   \n",
    "two.R": `stopifnot(!exists("x"), !file.exists("one.Rout.save"),
      identical(readBin("nested/file.bin", "raw", 20L), as.raw(c(0,255,128,13,10,0))))
      options(error=function() invisible(NULL))
      stop("recoverable")
      cat("after\\n")`,
    "two.Rout.save": "private expected output\n",
  });
  assert.equal(report.firstBlocker, null);
  assert.equal(report.outcome, "completed");
  assert.equal(report.nestedRFiles, 1);
  assert.equal(report.completed, 2);
  assert.equal(report.outputExpectations, 2);
  assert.deepEqual(report.observations, [
    {
      path: "tests/one.R",
      recoveredErrors: [],
      warnings: 0,
      savedOutput: "mismatch",
      displayWhitespace: "match",
    },
    {
      path: "tests/two.R",
      recoveredErrors: ["NRE2300"],
      warnings: 0,
      savedOutput: "mismatch",
      displayWhitespace: "mismatch",
    },
  ]);
  assert.doesNotMatch(JSON.stringify(report), /private|hello|after|recoverable/u);
});

test("corpus diagnostics stop at the first script error and identify missing dependencies", async (t) => {
  const report = await probe(t, {
    "a.R": 'cat("private output")',
    "b.R": "library(missingExamplePackage)",
    "c.R": 'stop("unreachable")',
  });
  assert.equal(report.outcome, "failed");
  assert.equal(report.entrypoints, 3);
  assert.equal(report.completed, 1);
  assert.equal(report.observations[0].savedOutput, "no-expectation");
  assert.deepEqual(report.firstBlocker, {
    stage: "tests",
    path: "tests/b.R",
    code: "NRE2221",
    missingPackage: "missingExamplePackage",
  });
  assert.doesNotMatch(JSON.stringify(report), /private|unreachable/u);
});

test("nested R files alone do not constitute a completed suite", async (t) => {
  const report = await probe(t, { "nested/helper.R": 'stop("must not run")' });
  assert.equal(report.outcome, "no-entrypoint");
  assert.equal(report.completed, 0);
  assert.equal(report.firstBlocker.code, "no-entrypoint");
});
