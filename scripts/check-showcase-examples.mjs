// Run every showcase example through the built NativR bundle and, when an Rscript oracle is
// configured (NATIVR_RSCRIPT or --rscript), through GNU R. Standard output and standard error
// must match the oracle exactly; without an oracle each example only has to run without error.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const { values } = parseArgs({
  options: {
    rscript: { type: "string" },
    only: { type: "string", multiple: true, default: [] },
  },
});
const rscript = values.rscript ?? process.env.NATIVR_RSCRIPT;
const examples = JSON.parse(
  await readFile(path.join(root, "apps", "showcase", "src", "examples.json"), "utf8"),
).filter((example) => values.only.length === 0 || values.only.includes(example.id));

const dist = path.join(root, "packages", "nativr", "dist");
if (!existsSync(path.join(dist, "index.js"))) throw new Error("Run pnpm build first.");
const { createR } = await import(path.join(dist, "index.js"));
const wasm = async (name) => {
  const bytes = await readFile(path.join(dist, "assets", `${name}.wasm`));
  return new URL(`data:application/wasm;base64,${bytes.toString("base64")}`);
};
const assets = {
  treeSitterRuntimeWasm: await wasm("web-tree-sitter"),
  rGrammarWasm: await wasm("tree-sitter-r"),
};

function oracle(code) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "nativr-showcase-"));
  try {
    const file = path.join(directory, "example.R");
    // A null PDF device keeps base graphics from writing Rplots.pdf; plots are not compared.
    writeFileSync(file, `invisible(pdf(NULL))\n${code}\n`);
    const result = spawnSync(rscript, ["--vanilla", file], {
      cwd: directory,
      encoding: "utf8",
      env: { ...process.env, LC_ALL: "C", LANG: "C", LC_CTYPE: "C" },
    });
    return { stdout: result.stdout, stderr: result.stderr, status: result.status };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

let failures = 0;
for (const example of examples) {
  const r = await createR({ execution: "inline", assets, runtimeProfile: "large-browser" });
  let stdout = "";
  let stderr = "";
  let problem;
  try {
    const result = await r.evalDetailed(example.code, { printVisibleTopLevel: true });
    for (const event of result.output) {
      if (event.stream === "stdout") stdout += event.text;
      else stderr += event.text;
    }
    for (const warning of result.warnings) stderr += `Warning: ${warning.message}\n`;
    if (result.topLevelErrors.length > 0) problem = result.topLevelErrors[0].message;
  } catch (error) {
    problem = error instanceof Error ? error.message : String(error);
  } finally {
    await r.dispose();
  }
  if (problem !== undefined) {
    failures += 1;
    console.log(`FAIL ${example.id}: ${problem}`);
    continue;
  }
  if (!rscript) {
    console.log(`PASS ${example.id} [runs]`);
    continue;
  }
  const expected = oracle(example.code);
  const mismatches = [];
  if (expected.status !== 0) mismatches.push(`GNU R exited with ${expected.status}`);
  if (expected.stdout !== stdout) mismatches.push("stdout");
  if (expected.stderr !== stderr) mismatches.push("stderr");
  if (mismatches.length === 0) {
    console.log(`PASS ${example.id} [matches GNU R]`);
    continue;
  }
  failures += 1;
  console.log(`FAIL ${example.id}: ${mismatches.join(", ")} differ`);
  const expectedLines = (expected.stdout + "\n--- stderr ---\n" + expected.stderr).split("\n");
  const actualLines = (stdout + "\n--- stderr ---\n" + stderr).split("\n");
  for (let index = 0; index < Math.max(expectedLines.length, actualLines.length); index += 1) {
    if (expectedLines[index] !== actualLines[index]) {
      console.log(`  line ${index + 1}`);
      console.log(`    R:      ${JSON.stringify(expectedLines[index])}`);
      console.log(`    NativR: ${JSON.stringify(actualLines[index])}`);
      break;
    }
  }
}
console.log(
  `Showcase examples: ${examples.length - failures}/${examples.length} ${rscript ? "match GNU R" : "run"}.`,
);
if (failures > 0) process.exitCode = 1;
