import { strict as assert } from "node:assert";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { installBundledWorker } from "./lib/bundled-worker.mjs";
import { runNode, runPnpm } from "./lib/commands.mjs";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const temporaryRoot = path.resolve(os.tmpdir(), "nativr-pack-smoke");
const packRoot = path.join(temporaryRoot, "tarball");
const consumerRoot = path.join(temporaryRoot, "consumer");
const packageToolConsumerRoot = path.join(temporaryRoot, "package-tool-consumer");
const packageFixtureRoot = path.join(packageToolConsumerRoot, "fixture");
verifyTemporaryRoot(temporaryRoot);

await rm(temporaryRoot, { recursive: true, force: true });
await mkdir(packRoot, { recursive: true });
await mkdir(path.join(consumerRoot, "src"), { recursive: true });

try {
  if (process.env.NATIVR_PACK_SMOKE_SKIP_BUILD !== "1" && !process.argv.includes("--skip-build")) {
    await runNode(path.join(root, "scripts", "build.mjs"), [], { cwd: root });
  }
  await runPnpm(
    [
      "--config.verify-deps-before-run=false",
      "--filter",
      "@nativr/nativr",
      "pack",
      "--pack-destination",
      packRoot,
    ],
    { cwd: root },
  );
  const tarballs = (await readdir(packRoot)).filter((file) => file.endsWith(".tgz"));
  const tarball = tarballs[0];
  if (tarball === undefined) throw new Error("pnpm pack did not create a tarball.");
  const tarballPath = path.join(packRoot, tarball);

  await writeFile(
    path.join(consumerRoot, "package.json"),
    `${JSON.stringify(
      {
        name: "nativr-pack-smoke-consumer",
        private: true,
        type: "module",
        packageManager: "pnpm@11.17.0",
        dependencies: { "@nativr/nativr": `file:${tarballPath.replaceAll("\\", "/")}` },
        devDependencies: { vite: "6.4.3" },
        scripts: { build: "vite build" },
      },
      null,
      2,
    )}\n`,
  );
  await writeFile(
    path.join(consumerRoot, "index.html"),
    '<!doctype html><html><body><div id="app"></div><script type="module" src="/src/main.ts"></script></body></html>\n',
  );
  await writeFile(
    path.join(consumerRoot, "pnpm-workspace.yaml"),
    "allowBuilds:\n  esbuild: true\n",
  );
  await writeFile(
    path.join(consumerRoot, "src", "main.ts"),
    [
      'import { createR, openProject, type NativRProject } from "@nativr/nativr";',
      "export async function runFile(file: File): Promise<void> {",
      "  const project: NativRProject = await openProject(new Uint8Array(await file.arrayBuffer()));",
      "  try { await project.run(); } finally { await project.dispose(); }",
      "}",
      "async function main() {",
      "  const runtime = await createR();",
      '  const app = document.querySelector("#app");',
      '  if (app !== null) app.textContent = String(await runtime.eval("1 + 1"));',
      "  await runtime.dispose();",
      "}",
      "void main();",
      "",
    ].join("\n"),
  );
  await runPnpm(
    [
      "--config.verify-deps-before-run=false",
      "--dir",
      consumerRoot,
      "install",
      "--frozen-lockfile=false",
    ],
    {
      cwd: root,
    },
  );
  await writeFile(
    path.join(consumerRoot, "tsconfig.json"),
    `${JSON.stringify(
      {
        compilerOptions: {
          strict: true,
          noEmit: true,
          target: "ES2022",
          module: "ESNext",
          moduleResolution: "Bundler",
          lib: ["ES2022", "DOM"],
          types: [],
          skipLibCheck: false,
        },
        include: ["src/**/*.ts"],
      },
      null,
      2,
    )}\n`,
  );
  await runNode(path.join(root, "node_modules", "typescript", "bin", "tsc"), [
    "--project",
    path.join(consumerRoot, "tsconfig.json"),
  ]);
  console.log("Packed consumer declaration typecheck: passed");
  await runPnpm(["--config.verify-deps-before-run=false", "--dir", consumerRoot, "build"], {
    cwd: root,
  });
  console.log(`Packed consumer build: passed (${tarball})`);

  await runPnpm(
    [
      "--config.verify-deps-before-run=false",
      "--filter",
      "@nativr/package-tools",
      "pack",
      "--pack-destination",
      packRoot,
    ],
    { cwd: root },
  );
  const packageToolTarball = (await readdir(packRoot)).find((file) =>
    file.startsWith("nativr-package-tools-"),
  );
  if (packageToolTarball === undefined) {
    throw new Error("pnpm pack did not create the package-tools tarball.");
  }
  const packageToolTarballPath = path.join(packRoot, packageToolTarball);
  await mkdir(path.join(packageFixtureRoot, "R"), { recursive: true });
  await writeFile(
    path.join(packageToolConsumerRoot, "package.json"),
    `${JSON.stringify(
      {
        name: "nativr-package-tool-smoke-consumer",
        private: true,
        type: "module",
        packageManager: "pnpm@11.17.0",
        dependencies: {
          "@nativr/package-tools": `file:${packageToolTarballPath.replaceAll("\\", "/")}`,
        },
      },
      null,
      2,
    )}\n`,
  );
  await writeFile(
    path.join(packageFixtureRoot, "DESCRIPTION"),
    "Package: smokefixture\nVersion: 1.0.0\nLicense: MIT\nNeedsCompilation: no\n",
  );
  await writeFile(path.join(packageFixtureRoot, "NAMESPACE"), "export(double)\n");
  await writeFile(path.join(packageFixtureRoot, "R", "double.R"), "double <- function(x) x * 2\n");
  await runPnpm(
    [
      "--config.verify-deps-before-run=false",
      "--dir",
      packageToolConsumerRoot,
      "install",
      "--frozen-lockfile=false",
    ],
    { cwd: root },
  );
  const packageToolCli = path.join(
    packageToolConsumerRoot,
    "node_modules",
    "@nativr",
    "package-tools",
    "dist",
    "cli.js",
  );
  const artifactPath = path.join(packageToolConsumerRoot, "smokefixture.json");
  await runNode(packageToolCli, ["pack", packageFixtureRoot, "--output", artifactPath], {
    cwd: packageToolConsumerRoot,
  });
  await runNode(packageToolCli, ["verify", artifactPath], { cwd: packageToolConsumerRoot });
  const comparatorSmoke = path.join(packageToolConsumerRoot, "saved-output-smoke.mjs");
  await writeFile(
    comparatorSmoke,
    [
      'import assert from "node:assert/strict";',
      'import { comparePackageSavedOutput, comparePackageCheckObservation, createPackageCheckReport, inspectPackageDescription, PACKAGE_CHECK_STAGES } from "@nativr/package-tools";',
      'assert.equal(inspectPackageDescription("Package: x\\nVersion: 1\\n").checks.find(check => check.id === "DESCRIPTION:package-name").status, "failed");',
      'const script = { path: "tests/smoke.R", source: "print(1)", expectedOutput: { path: "tests/smoke.Rout.save", source: "[1] 1\\n" } };',
      'const options = { policyVersion: 1, expectedFormat: "display-only", comparison: "exact-text" };',
      'assert.equal(comparePackageSavedOutput(script, "[1] 1\\n", options).outcome, "match");',
      'assert.equal(comparePackageSavedOutput(script, "[1] 2\\n", options).firstDifference.column, 5);',
      'const observation = { status: "completed", freshSession: true, outputComplete: true, conditionsComplete: true, stdout: "[1] 1\\n", stderr: "", conditions: [] };',
      "const comparison = { policyVersion: 1, adaptations: [] };",
      'assert.equal(comparePackageCheckObservation(observation, observation, comparison).outcome, "match");',
      'assert.equal(comparePackageCheckObservation(observation, { ...observation, stdout: "[1] 2\\n" }, comparison).rawDifference.field, "stdout");',
      "const report = createPackageCheckReport({",
      '  package: { name: "smokefixture", version: "1.0.0" },',
      "  provenance: {",
      '    sourceSha256: "a".repeat(64), artifactSha256: "b".repeat(64), capabilitySha256: "c".repeat(64),',
      '    oracle: { implementation: "GNU R", version: "4.6.1" }, semanticProfile: "0.301.0",',
      "    runtimeLimits: { maxSteps: 1000, maxCallDepth: 100, maxVectorLength: 1000, maxOutputBytes: 1000, maxPackageResourceBytes: 1000 },",
      "  },",
      "  comparison, stages: [], observations: [],",
      "});",
      "assert.equal(report.p7Eligible, false);",
      "assert.equal(report.stages.length, PACKAGE_CHECK_STAGES.length);",
      'assert.equal(report.firstBlocker.code, "missing-oracle-observation");',
    ].join("\n"),
  );
  await runNode(comparatorSmoke, [], { cwd: packageToolConsumerRoot });
  console.log(`Package-tools tarball CLI: passed (${packageToolTarball})`);

  const projectFile = path.join(packageToolConsumerRoot, "analysis.nativr.json");
  await writeFile(
    path.join(packageToolConsumerRoot, "main.R"),
    "print(smokefixture::double(21))\n",
  );
  await runNode(
    packageToolCli,
    ["project", ".", "--package", artifactPath, "--output", projectFile],
    { cwd: packageToolConsumerRoot },
  );
  const dist = path.join(consumerRoot, "node_modules", "@nativr", "nativr", "dist");
  const assets = await installBundledWorker(dist);
  const { openProject } = await import(pathToFileURL(path.join(dist, "index.js")).href);
  const project = await openProject(await readFile(projectFile), { assets });
  try {
    assert.deepEqual(project.packages, ["smokefixture@1.0.0"]);
    assert.match((await project.run()).output.map((event) => event.text).join(""), /\[1\]\s+42/);
  } finally {
    await project.dispose();
  }
  console.log("Packed project CLI and Worker: passed");
} finally {
  await rm(consumerRoot, { recursive: true, force: true });
  await rm(packageToolConsumerRoot, { recursive: true, force: true });
}

function verifyTemporaryRoot(target) {
  const temporaryDirectory = path.resolve(os.tmpdir());
  const relative = path.relative(temporaryDirectory, target);
  if (relative.startsWith("..") || path.isAbsolute(relative) || relative === "") {
    throw new Error(`Unsafe temporary path: ${target}`);
  }
}
