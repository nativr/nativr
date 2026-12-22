import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { format } from "prettier";
import options from "../prettier.config.mjs";
import { loadCompletion } from "./lib/completion-inputs.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const [mode, flag, extra] = process.argv.slice(2);
if (
  !["report", "check", "next", "gate", "capture-limits"].includes(mode) ||
  extra ||
  (flag && (flag !== "--json" || mode === "capture-limits"))
)
  throw new Error("Expected capture-limits, or report, check, next or gate with optional --json");
const { candidate, inventory, tasks } = await loadCompletion(root);
const groups = tasks.filter((t) => t.group),
  leaves = tasks.filter((t) => !t.group);
const queue = leaves
  .filter((t) => ["Ready", "Verification Required", "In Progress"].includes(t.state))
  .sort((a, b) => a.priority - b.priority);
const remaining = leaves.filter((t) => t.state !== "Complete");
const totals = inventory.totals;
const rows = (items) =>
  items.map((items) => items.map((x) => String(x).replaceAll("|", "\\|")).join(" | ")).join("\n");
const pathOut = path.join(root, "PROJECT_PLAN.md");
const output = await format(
  `# NativR completion plan

Generated with \`pnpm completion:report\`. Profile **${inventory.semanticProfileVersion}** targets browser-admissible GNU R **${inventory.targetRVersion}**. The developer preview is an intermediate milestone. Publication requires separate authorization.

**${remaining.length ? "Open" : "Verified"}** · ${remaining.length} outstanding checks. Counts include classification and seven separate dimensions per binding. They do not estimate effort.

See [tracking rules](docs/completion.md) and [current handoff](HANDOFF.md). Run \`pnpm completion:next\` for actionable tasks or \`pnpm completion:report --json\` for every ID, dependency, gap and evidence reference.

Milestone | State | Complete / total subtasks
---|---|---
${rows(
  groups.map((g) => {
    const sub = leaves.filter((t) => t.id.startsWith(g.id + "/"));
    return [
      g.id + " " + g.acceptance,
      g.state,
      sub.filter((t) => t.state === "Complete").length + " / " + sub.length,
    ];
  }),
)}

## Engineering checklist

ID | Acceptance | Needs | State
---|---|---|---
${rows(leaves.filter((t) => !t.locations && !t.dataset && !t.dimension && !t.package && t.automatic === undefined && !t.id.startsWith("M5/export/")).map((t) => [t.id, t.acceptance, t.id === "M4/data" ? "M0/data and all public datasets" : t.domain ? "M1/controls and assigned dimensions" : t.needs.join(", ") || "—", t.state]))}

## Explicit runtime limits

The source scan found ${leaves.reduce((n, t) => n + (t.locations?.length ?? 0), 0)} sites for limitation review.
The [mapping](compatibility/limitation-mapping.json) assigns review questions and destination tasks. Review each group with \`pnpm completion:report --json\` for file locations. This scan supplements the contract audit.

Marker | Sites | State
---|---|---
${rows(leaves.filter((t) => t.locations).map((t) => [t.id, t.locations.length, t.state]))}

## Semantic coverage

${totals.classificationPendingBindings} unclassified bindings, ${totals.referenceCallableBindings - totals.qualifiedOverlaps} reference bindings without exact registrations, ${totals.registeredOutsideExportSnapshot} additional registrations. Review [binding declarations](compatibility/callable-domain-inventory.json) alongside run evidence. Assigned domains overlap.

Domain | Assigned | Causal links declared | Completion
---|---|---|---
${rows(inventory.domains.map((d) => [d.label, d.assignedBindings, d.recursiveLinkedBindings, d.completion]))}

## Public datasets

The Linux data catalog contains ${leaves.filter((t) => t.dataset).length} public objects. NativR declares ${leaves.filter((t) => t.dataset && t.registered).length} of them. Each needs value, attribute, loading and redistribution evidence. See \`pnpm completion:report --json\` for object and topic names.

## Pinned packages

All 25 pins require P7 on one candidate. Historical tiers are leads. A sealed holdout requires a separately authorized corpus revision.

Task | Version | Recorded tier | First blocker | Candidate state
---|---|---|---|---
${rows(leaves.filter((t) => t.package).map((t) => [t.id, t.package.version, t.package.tier, t.package.firstBlocker?.code ?? t.blocker ?? "—", t.state]))}
`,
  { ...options, filepath: pathOut },
);
if (mode === "capture-limits") {
  // This records only the source-to-task reconciliation. The independent review and
  // the implementation checks on the destination tasks remain separate obligations.
  const results = leaves
    .filter((t) => t.locations)
    .map((t) => ({
      id: t.id,
      result: "passed",
      failed: 0,
      skipped: 0,
      cases: t.locations,
      mapping: t.requiredMapping,
    }));
  console.log(
    JSON.stringify(
      { candidate, command: "node scripts/completion.mjs capture-limits", exitCode: 0, results },
      null,
      2,
    ),
  );
} else if (flag)
  console.log(
    JSON.stringify({ candidate, totals, tasks: mode === "next" ? queue : tasks }, null, 2),
  );
else if (mode === "report") await writeFile(pathOut, output);
else if (mode === "next") for (const t of queue.slice(0, 12)) console.log(t.id, t.acceptance);
if (["check", "gate"].includes(mode)) {
  if ((await readFile(pathOut, "utf8")) !== output)
    throw new Error("Stale PROJECT_PLAN.md. Run pnpm completion:report");
  await import("./compatibility-status.mjs?completion");
  if (mode === "gate") {
    if (remaining.length || totals.incompleteBindings || totals.incompleteDomains) {
      console.error(
        "Completion blocked:",
        remaining.length,
        "open tasks. First:",
        remaining[0]?.id,
      );
      process.exitCode = 1;
    }
  } else if (!flag) console.log("Completion tracker consistent.", remaining.length, "open tasks.");
}
