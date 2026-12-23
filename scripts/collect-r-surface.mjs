import { isDeepStrictEqual } from "node:util";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { format } from "prettier";

import prettierOptions from "../prettier.config.mjs";
import { referenceObservations } from "./lib/reference-audit.mjs";
import { run } from "./lib/commands.mjs";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const oraclePath = path.join(root, "scripts", "r-surface-oracle.R");
const outputPath = path.join(root, "compatibility", "gnu-r", "surface.json");
const mode = process.argv[2];
if (
  process.argv.length > 3 ||
  ![undefined, "--linux", "--check-linux", "--capture-linux"].includes(mode)
)
  throw new Error("Expected --linux, --check-linux or --capture-linux");
const capture = mode === "--capture-linux";
const loadCompletion = capture
  ? (await import("./lib/completion-inputs.mjs")).loadCompletion
  : undefined;
const before = capture ? (await loadCompletion(root)).candidate : undefined;
const datasets = [];
const syntax = [];
const result = await run(
  process.env.NATIVR_RSCRIPT || "Rscript",
  ["--vanilla", oraclePath, ...(mode ? ["--datasets"] : [])],
  {
    cwd: root,
    capture: true,
  },
);

const metadata = {};
const packages = new Map();
for (const line of result.stdout.split(/\r?\n/u)) {
  if (line.length === 0) continue;
  const fields = line.split("\t");
  if (fields[0] === "HEAD") {
    syntax.push({ expression: decode(fields[1]), head: decode(fields[2]) });
    continue;
  }
  if (fields[0] === "DATA") {
    datasets.push({ name: decode(fields[1]), topic: decode(fields[2]) });
    continue;
  }
  if (fields[0] === "META") {
    metadata[fields[1] ?? ""] = decode(fields[2] ?? "");
    continue;
  }
  if (fields[0] === "PACKAGE") {
    packages.set(fields[1] ?? "", {
      name: fields[1] ?? "",
      reportedExportCount: Number(fields[2] ?? 0),
      exports: [],
    });
    continue;
  }
  if (fields[0] !== "SYMBOL") {
    throw new Error(`Unexpected R surface record: ${line}`);
  }
  const packageName = fields[1] ?? "";
  const packageRecord = packages.get(packageName);
  if (packageRecord === undefined) {
    throw new Error(`R surface symbol appeared before package '${packageName}'.`);
  }
  packageRecord.exports.push({
    name: decode(fields[2] ?? ""),
    type: fields[3] ?? "unknown",
    callable: fields[4] === "1",
    // A primitive without an args() signature has no statically known formals.
    formals:
      fields[6] === "unknown"
        ? null
        : fields[5] === undefined || fields[5] === ""
          ? []
          : fields[5].split(",").map((field) => decode(field)),
    ...(fields[6] === "args" || fields[6] === "unknown" ? { signature: fields[6] } : {}),
  });
}

for (const packageRecord of packages.values()) {
  if (packageRecord.exports.length !== packageRecord.reportedExportCount) {
    throw new Error(
      `${packageRecord.name} reported ${packageRecord.reportedExportCount} exports but emitted ${packageRecord.exports.length}.`,
    );
  }
}

const snapshot = {
  schemaVersion: 1,
  provenance: {
    kind: "black-box-interface-observation",
    policy: "docs/clean-room.md",
    implementationBodiesCollected: false,
  },
  reference: {
    version: metadata.version ?? "unknown",
    platform: metadata.platform ?? "unknown",
  },
  packages: [...packages.values()],
};
const destination = mode ? path.join(path.dirname(outputPath), "linux-audit.json") : outputPath;
const report = mode ? await compareLinux() : snapshot;
const rendered = await format(JSON.stringify(report), {
  ...prettierOptions,
  filepath: destination,
});
if (mode === "--check-linux" || capture) {
  if (rendered !== (await readFile(destination, "utf8")))
    throw new Error("Linux reference audit drift");
} else {
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, rendered);
}
async function compareLinux() {
  const baseline = JSON.parse(await readFile(outputPath, "utf8"));
  if (
    !/^R version 4\.6\.1 \(2026-06-24\)$/.test(metadata.version) ||
    !/^x86_64-(pc-)?linux-gnu$/.test(metadata.platform) ||
    baseline.reference.platform !== "x86_64-w64-mingw32" ||
    packages.size !== 7 ||
    datasets.length !== 108 ||
    metadata.loadedTopics !== "91" ||
    metadata.license !== "Part of R 4.6.1"
  )
    throw new Error("Expected pinned Linux R 4.6.1 and Windows baseline");
  const namespaces = baseline.packages.map((previous) => {
    const current = packages.get(previous.name);
    const old = new Map(previous.exports.map((x) => [x.name, x]));
    const live = new Map(current.exports.map((x) => [x.name, x]));
    if (
      live.size !== current.reportedExportCount ||
      old.size !== previous.reportedExportCount ||
      current.exports.some((x) => x.type === "error")
    )
      throw new Error("Incomplete exports for " + previous.name);
    return {
      name: current.name,
      count: live.size,
      windowsOnly: previous.exports.filter((x) => !live.has(x.name)).map((x) => x.name),
      linuxOnly: current.exports.filter((x) => !old.has(x.name)),
      changed: current.exports.filter(
        (x) => old.has(x.name) && !isDeepStrictEqual(old.get(x.name), x),
      ),
    };
  });
  return {
    schemaVersion: 1,
    provenance: snapshot.provenance,
    reference: snapshot.reference,
    baselineSha256: createHash("sha256").update(JSON.stringify(baseline)).digest("hex"),
    namespaces,
    syntax,
    datasets,
  };
}
if (capture) {
  const glibc = /^glibc (\d+\.\d+)$/.exec(metadata.iconv)?.[1];
  if (!glibc || result.stderr.trim() || process.env.LC_ALL !== "C")
    throw new Error("Expected a warning-free Linux glibc oracle run with LC_ALL=C");
  const { candidate, tasks } = await loadCompletion(root);
  if (candidate !== before) throw new Error("Completion candidate changed during capture");
  const live = referenceObservations(snapshot.packages, syntax, datasets);
  const results = Object.entries(live).map(([id, observations]) => {
    const task = tasks.find((item) => item.id === id);
    if (!isDeepStrictEqual(observations, task?.requiredObservations))
      throw new Error("Live observations disagree with the reconstructed reference for " + id);
    return {
      id,
      result: "passed",
      failed: 0,
      skipped: 0,
      cases: Object.keys(observations),
      oracle: "4.6.1",
      platform: "x86_64-linux-gnu",
      glibc,
      observations,
      ...(id === "M0/data" ? { packageLicense: metadata.license } : {}),
    };
  });
  console.log(
    JSON.stringify(
      {
        candidate,
        command: "LC_ALL=C node scripts/collect-r-surface.mjs --capture-linux",
        exitCode: 0,
        results,
      },
      null,
      2,
    ),
  );
} else
  console.log(
    `Collected ${snapshot.packages.reduce((total, entry) => total + entry.exports.length, 0)} exported symbols from ${snapshot.packages.length} GNU R core namespaces.`,
  );

function decode(value) {
  return decodeURIComponent(value.replaceAll("+", "%20"));
}
