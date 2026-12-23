import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

// Keep all historical obligations. Use Linux signatures where both platforms export a name.
export async function readReferenceAudit(root) {
  const read = async (name) =>
    JSON.parse(await readFile(path.join(root, "compatibility/gnu-r", name + ".json"), "utf8"));
  const [baseline, audit] = await Promise.all([read("surface"), read("linux-audit")]);
  const digest = createHash("sha256").update(JSON.stringify(baseline)).digest("hex");
  if (
    audit.schemaVersion !== 1 ||
    audit.baselineSha256 !== digest ||
    audit.provenance.implementationBodiesCollected !== false ||
    !/^x86_64-(pc-)?linux-gnu$/.test(audit.reference.platform) ||
    audit.reference.version !== "R version 4.6.1 (2026-06-24)" ||
    audit.namespaces.length !== 7 ||
    baseline.packages.length !== 7
  )
    throw new Error("Stale or incompatible Linux reference audit");
  const packages = baseline.packages.map((pkg) => {
    const delta = audit.namespaces.find((item) => item.name === pkg.name);
    const names = new Set(pkg.exports.map((x) => x.name));
    if (
      !delta ||
      delta.count !== names.size - delta.windowsOnly.length + delta.linuxOnly.length ||
      delta.windowsOnly.some((name) => !names.has(name)) ||
      delta.changed.some((x) => !names.has(x.name) || delta.windowsOnly.includes(x.name)) ||
      [...delta.changed, ...delta.linuxOnly].some((x) => !x.callable) ||
      delta.linuxOnly.some((x) => names.has(x.name)) ||
      new Set([
        ...delta.windowsOnly,
        ...delta.changed.map((x) => x.name),
        ...delta.linuxOnly.map((x) => x.name),
      ]).size !==
        delta.windowsOnly.length + delta.changed.length + delta.linuxOnly.length
    )
      throw new Error("Invalid reference delta for " + pkg.name);
    const exports = [
      ...pkg.exports.map((x) => delta.changed.find((y) => y.name === x.name) ?? x),
      ...delta.linuxOnly,
    ];
    return { name: pkg.name, reportedExportCount: exports.length, exports };
  });
  const datasets = audit.datasets;
  if (
    datasets.length !== 108 ||
    new Set(datasets.map((x) => x.name)).size !== datasets.length ||
    datasets.some((x) => !x.name?.trim() || !x.topic?.trim())
  )
    throw new Error("Incomplete datasets inventory");
  const surface = {
    ...baseline,
    reference: {
      version: audit.reference.version,
      platform: audit.reference.platform + " + " + baseline.reference.platform,
    },
    packages,
  };
  const syntax = audit.syntax;
  if (
    syntax.length !== 5 ||
    new Set(syntax.map((x) => x.expression)).size !== 5 ||
    syntax.some((x) => !x.head)
  )
    throw new Error("Incomplete implicit syntax audit");
  return {
    surface,
    datasets,
    syntax,
    auditDigest: createHash("sha256").update(JSON.stringify(audit)).digest("hex"),
  };
}
