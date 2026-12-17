import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const root = fileURLToPath(new URL("../../", import.meta.url));
const missingExecutable = path.join(root, ".tmp", `missing-rscript-${randomUUID()}.exe`);
const environment = {
  ...process.env,
  NATIVR_RSCRIPT: process.execPath,
  NATIVR_ALLOW_NON_NORMATIVE_R: "0",
};
const execute = promisify(execFile);
const options = {
  cwd: root,
  env: environment,
  encoding: "utf8",
  shell: false,
  windowsHide: true,
  timeout: 15_000,
  maxBuffer: 128 * 1024,
};

async function assertRejected(arguments_, diagnostic) {
  await assert.rejects(execute(process.execPath, arguments_, options), (error) => {
    assert.equal(error.code, 1);
    assert.match(error.stderr, diagnostic);
    assert.doesNotMatch(error.stdout, /SKIP|PASS/u);
    return true;
  });
}

for (const script of ["run-r-conformance.mjs", "run-r-conformance-v2.mjs", "package-check.mjs"]) {
  test(`${script} rejects a bad explicit oracle before collecting evidence`, async () => {
    const output = path.join(root, ".tmp", `unused-oracle-report-${randomUUID()}.json`);
    const arguments_ = [path.join(root, "scripts", script), "--rscript", missingExecutable];
    if (script === "package-check.mjs")
      arguments_.push("--package", "pkgconfig", "--source", `${output}.tar.gz`, "--output", output);
    await assertRejected(arguments_, /selected by --rscript could not run --version/u);
    assert.equal(existsSync(output), false);
  });
}

for (const script of ["run-r-conformance.mjs", "run-r-conformance-v2.mjs"]) {
  test(`${script} retains its version gate after a successful availability probe`, async () => {
    // Node accepts --version but is deliberately not GNU R. No R installation is required.
    await assertRejected(
      [path.join(root, "scripts", script), "--rscript", process.execPath],
      /requires GNU R 4\.6\.1; found unknown/u,
    );
  });
}

test("the separate bootstrap oracle requires a directory and retains the R version gate", async () => {
  const runner = path.join(root, "scripts", "run-r-conformance-v2.mjs");
  await assertRejected(
    [runner, "--bootstrap-dist", "--rscript", process.execPath],
    /requires a bootstrap build directory/u,
  );
  await assertRejected(
    [runner, "--bootstrap-dist", root, "--rscript", process.execPath],
    /requires GNU R 4\.6\.1; found unknown/u,
  );
});
