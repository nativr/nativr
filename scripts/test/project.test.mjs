import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { gzipSync } from "node:zlib";

import { openProject, MAX_PROJECT_BYTES } from "../../packages/nativr/dist/index.js";
import { packProject } from "../../packages/package-tools/dist/index.js";
import { installBundledWorker } from "../lib/bundled-worker.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const assets = await installBundledWorker(path.join(root, "packages/nativr/dist"));
const cli = path.join(root, "packages/package-tools/dist/cli.js");
const execute = promisify(execFile);
const thresholds = path.join(root, "examples/r-scripts/thresholds");
const sha = (data) => createHash("sha256").update(data).digest("hex");

function seal(bundle) {
  const unsigned = { ...bundle };
  delete unsigned.integrity;
  return JSON.stringify({ ...unsigned, integrity: "sha256-" + sha(JSON.stringify(unsigned)) });
}

async function fixture(t) {
  const dir = await mkdtemp(path.join(tmpdir(), "nativr-project-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(path.join(dir, "R"));
  await writeFile(path.join(dir, "R/helper.R"), "keep <- thresholds::at_most(10)\r\n");
  await writeFile(path.join(dir, "points.csv"), "x\n4\n10\n15\n");
  await writeFile(path.join(dir, "private.txt"), "excluded");
  await writeFile(
    path.join(dir, "main.R"),
    `source("R/helper.R")
stopifnot(!file.exists("private.txt"), !exists("x"))
x <- read.csv("points.csv")$x
writeLines("modified", "points.csv")
print(x[keep(x)])
last <- function(x) x`,
  );
  const options = { files: ["R/helper.R", "points.csv"], packages: [thresholds] };
  return { dir, options, bundle: await packProject(dir, options) };
}

test("project command packs exactly the selected files and preserves bytes deterministically", async (t) => {
  const { dir, bundle } = await fixture(t);
  const dest = path.join(dir, "out.nativr.json");
  const args = [
    cli,
    "project",
    dir,
    "--file",
    "points.csv",
    "--file",
    "R/helper.R",
    "--package",
    thresholds,
    "--output",
    dest,
  ];
  await execute(process.execPath, args);
  assert.equal(await readFile(dest, "utf8"), JSON.stringify(bundle));
  assert.deepEqual(
    bundle.files.map((f) => f.path),
    ["R/helper.R", "main.R", "points.csv"],
  );
  assert.deepEqual(
    Buffer.from(bundle.files[0].data, "base64"),
    await readFile(path.join(dir, "R/helper.R")),
  );
  await assert.rejects(execute(process.execPath, args), /EEXIST/);
  await assert.rejects(
    execute(process.execPath, [...args, "--repository", "https://packages.example.test"]),
    /require --install/,
  );
  await assert.rejects(
    execute(process.execPath, [...args, "--install", "../bad"]),
    /Invalid package name/,
  );
  await assert.rejects(
    execute(process.execPath, [...args, "--install", "thresholds"]),
    /conflicting repository package/,
  );
  await assert.rejects(packProject(dir, { files: ["main.R"] }), /Duplicate/);
  await assert.rejects(packProject(dir, { files: ["../other.R"] }), /Invalid/);
  await symlink(
    path.join(dir, "R"),
    path.join(dir, "link"),
    process.platform === "win32" ? "junction" : "dir",
  );
  await assert.rejects(packProject(dir, { files: ["link/helper.R"] }), /symlink/);
});

test("project validation rejects tampering, invalid paths, corrupt pins and excessive inputs before startup", async (t) => {
  const { bundle } = await fixture(t);
  await assert.rejects(
    openProject(JSON.stringify(bundle), { expectedIntegrity: "sha256-wrong" }),
    /integrity/,
  );
  await assert.rejects(openProject(new Uint8Array(MAX_PROJECT_BYTES + 1)), /oversized/);
  await assert.rejects(openProject(JSON.stringify({ ...bundle, entry: "other.R" })), /integrity/);
  for (const change of [
    (p) => (p.entry = "absent.R"),
    (p) => (p.files[0].path = "../out"),
    (p) => (p.files[0].path = "nativr://package/base"),
    (p) => (p.files[0].path = "C:\\test"),
    (p) => p.files.push(p.files[0]),
    (p) => p.files.push({ path: "R", data: "" }),
    (p) => (p.files[0].data = "AB=="),
    (p) => (p.files[0].data = "AA=="),
    (p) => (p.files[0].data = Buffer.alloc(1_000_001).toString("base64")),
    (p) => (p.lock.roots = []),
    (p) => (p.lock.packages[0].dependencies = ["missing"]),
    (p) => (p.lock.packages[0].version = "2"),
    (p) => (p.artifacts[0].bundle.rSources[0].source = "stop('tampered')"),
    (p) => (p.artifacts = []),
  ]) {
    const tampered = structuredClone(bundle);
    change(tampered);
    await assert.rejects(openProject(seal(tampered)), { code: "NRS5016" });
  }
});

test("locked transitive imports must precede dependents and satisfy DESCRIPTION", async (t) => {
  const { dir, options } = await fixture(t);
  const dep = path.join(dir, "pkg");
  await mkdir(path.join(dep, "R"), { recursive: true });
  await writeFile(
    path.join(dep, "DESCRIPTION"),
    "Package: consumer\nVersion: 1.0\nImports: thresholds (>= 0.1.0)\nLicense: MIT\n",
  );
  await writeFile(path.join(dep, "NAMESPACE"), "importFrom(thresholds, at_most)\nexport(build)\n");
  await writeFile(path.join(dep, "R/build.R"), "build <- function(x) at_most(x)\n");
  await assert.rejects(packProject(dir, { packages: [dep] }), /missing package/);
  const bundle = await packProject(dir, { ...options, packages: [dep, thresholds] });
  const project = await openProject(JSON.stringify(bundle), { execution: "inline", assets });
  assert.deepEqual(project.packages, ["thresholds@0.1.0", "consumer@1.0"]);
  await project.dispose();
  const broken = structuredClone(bundle);
  broken.artifacts.reverse();
  broken.lock.packages.reverse();
  await assert.rejects(openProject(seal(broken)), /Unsatisfied dependency/);
});

for (const execution of ["inline", "worker"]) {
  test(`fresh files, bindings, output and reset in ${execution}`, async (t) => {
    const { bundle } = await fixture(t);
    const bytes = Buffer.from(JSON.stringify(bundle));
    const project = await openProject(bytes, {
      assets,
      execution,
      expectedIntegrity: bundle.integrity,
      timeoutMs: 60000,
    });
    try {
      bytes.fill(0);
      for (let i = 0; i < 3; i++) {
        if (i === 2) await project.reset();
        const r = await project.run();
        assert.match(r.output.map((x) => x.text).join(""), /\[1\]\s+4\s+10/);
        assert.equal(r.visible, false);
        assert.deepEqual(r.warnings, []);
      }
    } finally {
      await project.dispose();
    }
    await assert.rejects(project.run(), { code: "NRS5001" });
  });
}

test("Worker interruption leaves the same project runnable", async (t) => {
  const { bundle } = await fixture(t);
  const project = await openProject(JSON.stringify(bundle), { assets, timeoutMs: 60000 });
  try {
    const first = project.run();
    const cancelled = assert.rejects(first, { code: "NRL4005" });
    await assert.rejects(project.reset(), /busy/);
    await Promise.all([cancelled, project.interrupt()]);
    assert.match((await project.run()).output[0].text, /4\s+10/);
  } finally {
    await project.dispose();
  }
});

const archives = process.env.NATIVR_PROJECT_ARCHIVES;
test(
  "unchanged pinned abind and numDeriv analysis runs in an isolated Worker",
  { skip: !archives },
  async (t) => {
    const corpus = JSON.parse(
      await readFile(path.join(root, "compatibility/package-corpus.json"), "utf8"),
    );
    const pins = ["abind", "numDeriv"].map((name) =>
      corpus.packages.find((p) => p.package === name && p.partition === "regression"),
    );
    const dir = await mkdtemp(path.join(tmpdir(), "nativr-project-index-"));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const packages = [];
    const records = [];
    for (const p of pins) {
      const file = path.join(archives, p.package + "_" + p.version + ".tar.gz");
      const bytes = await readFile(file);
      assert.equal(sha(bytes), p.sourceSha256);
      await writeFile(path.join(dir, path.basename(file)), bytes);
      const md5 = createHash("md5").update(bytes).digest("hex");
      records.push(`Package: ${p.package}\nVersion: ${p.version}\nMD5sum: ${md5}\n`);
      packages.push(file);
    }
    const bundle = await packProject(path.join(root, "examples/analysis"), {
      files: ["R/helpers.R", "data/observations.csv"],
      packages,
    });
    assert.deepEqual(
      bundle.artifacts.map((a) => a.integrity.value),
      pins.map((p) => p.artifactSha256),
    );
    const index = gzipSync(records.join("\n"));
    await writeFile(path.join(dir, "PACKAGES.gz"), index);
    const dest = path.join(dir, "result.nativr.json");
    const args = [
      "--import",
      new URL("./fixtures/project-repository.mjs", import.meta.url).href,
      cli,
      "project",
      path.join(root, "examples/analysis"),
      "--file",
      "R/helpers.R",
      "--file",
      "data/observations.csv",
      "--install",
      "numDeriv",
      "--install",
      "abind",
      "--repository",
      "https://packages.example.test",
      "--output",
      dest,
      "--expected-index-integrity",
    ];
    await assert.rejects(
      execute(process.execPath, [...args, "sha256-" + "0".repeat(64)], { cwd: dir }),
      /index integrity mismatch/,
    );
    await assert.rejects(readFile(dest), { code: "ENOENT" });
    const pin = "sha256-" + sha(index);
    const { stdout } = await execute(process.execPath, [...args, pin], { cwd: dir });
    assert.ok(stdout.includes(pin));
    const bytes = await readFile(dest);
    const installed = JSON.parse(bytes.toString());
    assert.deepEqual(installed.lock, bundle.lock);
    assert.equal(installed.indexIntegrity, pin);
    await rm(dir, { recursive: true, force: true });
    const project = await openProject(bytes, { assets, timeoutMs: 60000 });
    try {
      const result = await project.run();
      assert.deepEqual(result.warnings, []);
      assert.match(result.output.map((e) => e.text).join(""), /\[1,\]\s+1\s+3\s+\[2,\]\s+3\s+27/);
    } finally {
      await project.dispose();
    }
  },
);

const dbi = process.env.NATIVR_DBI_ARCHIVE;
test(
  "a pinned DBI source project retains S4 dispatch after offline reset",
  { skip: !dbi },
  async (t) => {
    const dir = await mkdtemp(path.join(tmpdir(), "nativr-dbi-"));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const bytes = await readFile(dbi);
    assert.equal(sha(bytes), "c7ecd8c0e14fa8aa6db2973d5a6068a58bb45f0a5a4cb8c8fcbbbba6d0c62791");
    const file = path.join(dir, "DBI_1.4.0.tar.gz");
    await writeFile(file, bytes);
    const bundle = await packProject(path.join(root, "examples/dbi"), { packages: [file] });
    assert.equal(
      bundle.artifacts[0].integrity.value,
      "fb90c5da0633dc7dc9381eaec39e290bf24fa82aec38453a54e0dfa7203139bb",
    );
    await rm(dir, { recursive: true, force: true });
    const project = await openProject(JSON.stringify(bundle), { assets, timeoutMs: 60000 });
    t.after(() => project.dispose());
    assert.deepEqual(project.packages, ["DBI@1.4.0"]);
    for (let attempt = 0; attempt < 2; attempt++) {
      const result = await project.run();
      assert.deepEqual(result.warnings, []);
      assert.equal(
        result.output.map((e) => e.text).join(""),
        "[1] \"SELECT \\\"gross margin\\\" FROM sales WHERE seller = 'O''Brien'\"\n",
      );
    }
  },
);
