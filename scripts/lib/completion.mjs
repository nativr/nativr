import { isDeepStrictEqual } from "node:util";
import { createHash } from "node:crypto";
import { DOMAIN_IDS, BEHAVIORAL_DIMENSIONS } from "./callable-domain-inventory.mjs";
import { STAGES } from "./package-evidence.mjs";

export const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const digest = (value) => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
const requireThat = (ok, message) => {
  if (!ok) throw new Error(message);
};
export const milestones = [
  "Freeze and audit the target",
  "Validate the completion tracker",
  "Reproduce the baseline",
  "Qualify the developer preview",
  "Close semantic domains",
  "Cover every binding and export",
  "Run unchanged packages",
  "Verify supported platforms",
  "Qualify security and performance",
  "Sign off the candidate",
];

export function requirements({
  inventory,
  corpus,
  surface,
  datasets,
  observations,
  declarations,
  scope,
  limits = new Map(),
}) {
  const tasks = [];
  function add(id, acceptance, needs = [], details = {}) {
    tasks.push({ id, acceptance, needs, ...details });
  }
  for (const [id, acceptance, needs] of scope.tasks) {
    if (id === "M0/reference" || id === "M0/data")
      add(id, acceptance, needs, {
        requiredCases: Object.keys(observations[id]),
        requiredObservations: observations[id],
      });
    else if (id === "M4/data")
      add(id, acceptance, [...needs, ...datasets.map((x) => "M5/data/" + x.name)]);
    else add(id, acceptance, needs);
  }
  for (const [code, group] of limits) {
    add(
      "M0/limit/" + code,
      "Audit " +
        group.locations.length +
        " " +
        code +
        " sites and map each to a semantic task or tested boundary.",
      [],
      group,
    );
  }
  const packages = new Map(corpus.packages.map((p) => [p.package, p]));
  requireThat(
    scope.target === "4.6.1" &&
      corpus.targetR === scope.target &&
      inventory.targetRVersion === scope.target,
    "Wrong target",
  );
  requireThat(
    scope.pins.length === 25 &&
      packages.size === 25 &&
      corpus.packages.length === 25 &&
      new Set(scope.pins.map((p) => p[0])).size === 25,
    "Expected 25 distinct pins",
  );
  for (const [name, version, sha] of scope.pins) {
    const p = packages.get(name);
    requireThat(p?.version === version && p.sourceSha256 === sha, "Changed pin: " + name);
    add(
      "M6/" + name,
      "Pass P0–P7 for " + name + " " + version,
      ["M6/checker", ...(name === "Formula" ? ["M6/history"] : [])],
      { package: p, blocker: p.firstBlocker?.code, hold: p.partition === "holdout" },
    );
  }
  for (const os of ["Linux", "Windows", "macOS"])
    for (const engine of ["Chromium", "Firefox", "WebKit"])
      add(
        "M7/" + os + "/" + engine,
        "Pass Worker, package, graphics, isolation and recovery tests on " + engine + " / " + os,
        ["M2/build"],
      );
  for (const d of inventory.domains)
    add(
      "M4/" + d.id,
      d.requirement,
      [
        "M1/controls",
        ...inventory.callables
          .filter((r) => r.classification.domains?.includes(d.id))
          .flatMap((r) => BEHAVIORAL_DIMENSIONS.map((dim) => "M5/" + r.binding + "/" + dim)),
      ],
      { domain: d.id },
    );
  requireThat(
    DOMAIN_IDS.every((id) => tasks.some((t) => t.domain === id)),
    "Missing domain",
  );
  for (const row of inventory.callables) {
    const prefix = "M5/" + row.binding + "/";
    const classify = prefix + "classify";
    add(classify, "Assign reviewed domains to " + row.binding, [], {
      automatic: row.classification.status === "assigned",
    });
    for (const dim of BEHAVIORAL_DIMENSIONS) {
      add(prefix + dim, "Verify " + dim + " for " + row.binding, [classify], {
        binding: row.binding,
        dimension: dim,
        domains: row.classification.domains,
        registered: !!row.runtime,
        gaps: row.matrix?.find((x) => x.dimension === dim)?.remainingGaps ?? row.remainingGaps,
        links: row.recursiveCaseIds ?? [],
        declared: row.matrix?.find((x) => x.dimension === dim)?.evidence ?? [],
      });
    }
  }
  for (const p of surface.packages)
    for (const x of p.exports)
      if (!x.callable)
        add(
          "M5/export/" + p.name + "::" + x.name,
          "Verify " + p.name + "::" + x.name + " value, shape and availability",
          ["M1/tracker"],
        );
  for (const { name, topic } of datasets)
    add(
      "M5/data/" + name,
      "Verify datasets::" +
        name +
        " values, attributes, loading via data(" +
        topic +
        ") and redistribution provenance",
      ["M0/data", "M1/tracker"],
      {
        dataset: name,
        topic,
        registered: declarations.objects.has(name),
        topicDeclared: declarations.topics.has(topic),
      },
    );
  for (const [i, title] of milestones.entries()) {
    const id = "M" + i;
    const children = tasks.filter((t) => t.id.startsWith(id + "/")).map((t) => t.id);
    requireThat(children.length > 0, "Empty milestone " + id);
    add(
      id,
      title,
      [...children, ...(i === 9 ? milestones.slice(0, 9).map((_, n) => "M" + n) : [])],
      { group: true },
    );
  }
  return tasks;
}

// Reports are admitted only after independent review of the referenced, redacted run.
export function verifyRun(task, run, context) {
  const invalid = (reason) => requireThat(false, task.id + ": " + reason);
  if (
    run.candidate !== context.candidate ||
    !digest(run.candidate) ||
    run.result !== "passed" ||
    !run.reviewer?.trim() ||
    !run.command?.trim() ||
    run.failed !== 0 ||
    run.skipped !== 0 ||
    !Array.isArray(run.cases) ||
    !run.cases.length ||
    run.cases.some((id) => typeof id !== "string" || !id.trim()) ||
    new Set(run.cases).size !== run.cases.length
  )
    invalid("stale or incomplete evidence");
  if (!digest(run.report) || !digest(run.logHash)) invalid("missing run artifact");
  if (
    task.locations &&
    (!task.locations.every((x) => run.cases.includes(x) && run.mapping?.[x]?.length) ||
      run.cases.length !== task.locations.length ||
      (task.requiredMapping && !isDeepStrictEqual(task.requiredMapping, run.mapping)))
  )
    invalid("missing limitation mapping");
  if (task.requiredCases && !task.requiredCases.every((id) => run.cases.includes(id)))
    invalid("incomplete reference coverage");
  if (
    task.requiredObservations &&
    (!isDeepStrictEqual(task.requiredObservations, run.observations) ||
      run.cases.length !== task.requiredCases.length ||
      (task.id === "M0/data" && run.packageLicense !== "Part of R 4.6.1"))
  )
    invalid("inconsistent reference observations");
  if (task.hold) invalid("sealed holdout");
  if (
    task.domain ||
    task.dataset ||
    task.binding ||
    task.id === "M7/oracle" ||
    task.id === "M2/live" ||
    task.id === "M7/math" ||
    task.id === "M0/reference" ||
    task.id === "M0/data" ||
    task.package ||
    task.id.startsWith("M5/export/")
  ) {
    if (run.oracle !== "4.6.1" || run.platform !== "x86_64-linux-gnu" || !run.glibc?.trim())
      invalid("normative oracle required");
  }
  if (
    task.dataset &&
    (!task.topicDeclared ||
      !run.provenance?.trim() ||
      run.exception !== undefined ||
      !run.cases.every((id) => run.probes?.[id] === task.id))
  )
    invalid("missing dataset provenance or probes");
  if (task.dataset || task.binding || task.domain || task.id.startsWith("M5/export/")) {
    if (run.exception !== undefined) {
      if (
        task.domain ||
        !context.adaptations.has(run.exception) ||
        !run.justification?.trim() ||
        !run.cases.every((id) => context.foundation.has(id)) ||
        !run.cases.every((id) => run.probes?.[id] === task.id)
      )
        invalid("unverified platform exception");
    } else {
      if (
        task.registered === false ||
        !run.cases.every((id) => context.recursive.has(id)) ||
        (task.binding &&
          !run.cases.every(
            (id) => task.links.includes(id) || context.associations.get(id)?.includes(task.binding),
          )) ||
        run.controls !== "passed" ||
        !Array.isArray(run.remainingGaps) ||
        run.remainingGaps.length !== 0
      )
        invalid("missing implementation, recursive controls or gap review");
    }
  } else if (run.exception !== undefined) invalid("invalid waiver");
  if (
    task.id.split("/").length === 3 &&
    task.id.startsWith("M7/") &&
    task.id !== "M7/" + run.os + "/" + run.engine
  )
    invalid("wrong browser or OS");
  if (task.package) {
    const p = task.package;
    if (
      p.status !== "passing" ||
      p.tier !== "P7" ||
      p.firstBlocker !== null ||
      !digest(p.artifactSha256) ||
      run.source !== p.sourceSha256 ||
      run.artifact !== p.artifactSha256 ||
      run.originalRunner !== true ||
      !digest(run.dependencyClosure) ||
      run.repeatable !== true ||
      run.completeInventory !== true ||
      !Array.isArray(run.stages) ||
      run.stages.length !== STAGES.length ||
      !STAGES.every((id) =>
        run.stages.some(
          (s) =>
            s.id === id &&
            (s.status === "passed" ||
              (s.status === "inapplicable" && s.reason?.trim() && run.cases.includes(s.proof))),
        ),
      )
    )
      invalid("incomplete P7 evidence");
  }
}

export function evaluate(tasks, context, records = [], active = []) {
  const index = new Map(tasks.map((t) => [t.id, t]));
  requireThat(index.size === tasks.length, "Duplicate task");
  for (const task of tasks) {
    if (!task.requiredMapping) continue;
    for (const id of Object.values(task.requiredMapping)) {
      const target = index.get(id);
      requireThat(
        target && !target.group && target.automatic === undefined && /^M[4-8]\//.test(id),
        "Invalid limitation destination " + id,
      );
    }
  }
  const evidence = new Map();
  for (const run of records) {
    const t = index.get(run.id);
    requireThat(
      t && !t.group && t.automatic === undefined && !evidence.has(t.id),
      "Unknown, automatic or duplicate evidence " + run.id,
    );
    verifyRun(t, run, context);
    if (
      t.locations &&
      !t.locations.every((x) => {
        const target = index.get(run.mapping[x]);
        return target && !target.group && /^M[4-8]\//.test(target.id);
      })
    )
      throw new Error("Invalid limitation mapping");
    evidence.set(t.id, run);
  }
  for (const id of active)
    requireThat(
      index.has(id) && !index.get(id).group && !evidence.has(id),
      "Invalid active task " + id,
    );
  const visiting = new Set(),
    resolved = new Map();
  function visit(id) {
    if (resolved.has(id)) return resolved.get(id);
    const t = index.get(id);
    requireThat(
      t && /^M[0-9](\/|$)/.test(id) && t.acceptance.trim() && Array.isArray(t.needs),
      "Unknown or invalid task " + id,
    );
    requireThat(!visiting.has(id), "Dependency cycle at " + id);
    visiting.add(id);
    const missing = t.needs.filter((dep) => visit(dep).state !== "Complete");
    visiting.delete(id);
    const run = evidence.get(id);
    const state = t.hold
      ? "Blocked"
      : missing.length
        ? "Pending"
        : t.group || t.automatic === true || run
          ? "Complete"
          : active.includes(id)
            ? "In Progress"
            : t.blocker
              ? "Blocked"
              : t.registered || t.package?.tier === "P7"
                ? "Verification Required"
                : "Ready";
    const result = {
      ...t,
      state,
      priority: Number(t.id[1]),
      blocker: t.hold
        ? "Requires separate holdout authorization and corpus revision"
        : (missing[0] ?? t.blocker),
      evidence: run?.report,
      implementation:
        t.binding || t.dataset ? (t.registered ? "registered" : "absent") : t.package?.tier,
      verification: run
        ? run.exception
          ? "verified exception"
          : "verified"
        : t.automatic === true
          ? "assigned"
          : t.declared?.length
            ? "partial declaration"
            : "unverified",
    };
    resolved.set(id, result);
    return result;
  }
  return tasks.map((t) => visit(t.id));
}

export function projectInventory(inventory, tasks) {
  const completed = new Set(tasks.filter((t) => t.state === "Complete").map((t) => t.id));
  const callables = inventory.callables.map((row) => ({
    ...row,
    completion: BEHAVIORAL_DIMENSIONS.every((d) => completed.has("M5/" + row.binding + "/" + d))
      ? "complete"
      : "incomplete",
  }));
  const classified = callables.every((row) => row.classification.status === "assigned");
  const domains = inventory.domains.map((d) => ({
    ...d,
    completion:
      classified &&
      completed.has("M4/" + d.id) &&
      callables.every(
        (row) => !row.classification.domains.includes(d.id) || row.completion === "complete",
      )
        ? "complete"
        : "incomplete",
  }));
  const incomplete = (rows) => rows.filter((row) => row.completion === "incomplete").length;
  return {
    ...inventory,
    domains,
    callables,
    totals: {
      ...inventory.totals,
      incompleteBindings: incomplete(callables),
      incompleteDomains: incomplete(domains),
    },
  };
}
