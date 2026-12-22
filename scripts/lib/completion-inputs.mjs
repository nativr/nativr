import { datasetDeclarations } from "./dataset-declarations.mjs";
import { readReferenceAudit } from "./reference-audit.mjs";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { buildCallableDomainInventory } from "./callable-domain-inventory.mjs";
import { readCallableDomainSources } from "./callable-domain-inputs.mjs";
import { requirements, evaluate, projectInventory, hash } from "./completion.mjs";

const generatedPackageMetadata = new Set([
  "packages/nativr/README.md",
  "packages/nativr/LICENSE",
  "packages/nativr/NOTICE",
  "packages/package-tools/LICENSE",
]);

// Exclude generated ledgers, run outputs and active work so recording a run never invalidates itself.
async function fingerprint(root, inputs) {
  const files = [];
  async function visit(name) {
    const entries = await readdir(path.join(root, name), { withFileTypes: true });
    for (const f of entries) {
      const file = name + "/" + f.name;
      if (
        ["node_modules", "dist", "coverage", ".vite", "assets"].includes(f.name) &&
        f.isDirectory()
      )
        continue;
      if (f.isDirectory()) await visit(file);
      else if (f.isFile() && !generatedPackageMetadata.has(file)) files.push(file);
    }
  }
  for (const dir of ["packages", "apps", "scripts", "tests", "conformance", "testing", "patches"])
    await visit(dir);
  files.push(
    "README.md",
    "LICENSE",
    "NOTICE",
    "pnpm-lock.yaml",
    "package.json",
    "pnpm-workspace.yaml",
    "playwright.config.ts",
    "tsconfig.base.json",
    "vitest.config.ts",
    "docs/compatibility-contract.md",
  );
  const sums = [];
  const limits = new Map();
  for (const file of files.sort()) {
    const bytes = await readFile(path.join(root, file));
    sums.push([file, hash(bytes)]);
    if (!/^packages\/[^/]+\/src\/.*\.ts$/.test(file)) continue;
    // These are review leads, not a claim that every unsupported path uses this constructor.
    const source = bytes.toString();
    let offset = 0,
      line = 1;
    for (const match of source.matchAll(/\bnew RUnsupportedFeatureError\(\s*(?:"(NRU\d+)")?/g)) {
      const key = match[1] ?? "dynamic";
      if (!limits.has(key)) limits.set(key, []);
      line += source.slice(offset, match.index).split("\n").length - 1;
      offset = match.index;
      limits.get(key).push(file + ":" + line);
    }
  }
  return { candidate: hash(JSON.stringify([inputs, sums])), limits };
}
export async function loadCompletion(root) {
  const json = async (name) =>
    JSON.parse(await readFile(path.join(root, "compatibility", name + ".json"), "utf8"));
  const { surface, datasets, observations, auditDigest } = await readReferenceAudit(root);
  const declarations = datasetDeclarations(
    await readFile(path.join(root, "packages/base/src/core-packages.ts"), "utf8"),
  );
  const sources = await readCallableDomainSources(root, surface);
  const inventory = buildCallableDomainInventory(sources);
  const scope = await json("completion-scope"),
    corpus = await json("package-corpus"),
    evidence = await json("completion-evidence");
  if (
    evidence.schemaVersion !== 2 ||
    !Array.isArray(evidence.active) ||
    !Array.isArray(evidence.reports)
  )
    throw new Error("Invalid completion evidence");
  const { candidate, limits } = await fingerprint(root, [
    inventory.sourceDigests,
    auditDigest,
    scope,
    corpus.packages.map((p) => [p.package, p.partition, p.artifactSha256]),
  ]);
  const ids = (source) => new Set(JSON.parse(source).map((c) => c.id));
  const context = {
    candidate,
    recursive: ids(sources.oracleV2),
    associations: new Map(JSON.parse(sources.oracleV2).map((c) => [c.id, c.bindings ?? []])),
    foundation: ids(sources.foundation),
    adaptations: new Set(
      JSON.parse(sources.profiles).platformProfile.adaptations.map((a) => a.surface),
    ),
  };
  const records = [];
  for (const digest of evidence.reports) {
    if (!/^[a-f0-9]{64}$/.test(digest)) throw new Error("Invalid report digest");
    const report = await json("completion-runs/" + digest);
    if (hash(JSON.stringify(report)) !== digest || !report.results?.length)
      throw new Error("Corrupt report " + digest);
    if (!/^[a-f0-9]{64}$/.test(report.logHash)) throw new Error("Missing log hash");
    const log = await readFile(
      path.join(root, "compatibility", "completion-runs", report.logHash + ".txt"),
    );
    if (!log.length || hash(log) !== report.logHash) throw new Error("Stale execution log");
    const capture = JSON.parse(log.toString());
    if (
      capture.candidate !== candidate ||
      capture.command !== report.command ||
      capture.exitCode !== 0 ||
      JSON.stringify(capture.results) !== JSON.stringify(report.results)
    )
      throw new Error("Execution log disagrees with report");
    for (const result of report.results)
      records.push({
        ...result,
        logHash: report.logHash,
        candidate: report.candidate,
        reviewer: report.reviewer,
        command: report.command,
        report: digest,
      });
  }
  const tasks = evaluate(
    requirements({
      inventory,
      corpus,
      scope,
      limits,
      surface,
      datasets,
      observations,
      declarations,
    }),
    context,
    records,
    evidence.active,
  );
  return { candidate, inventory: projectInventory(inventory, tasks), tasks };
}
