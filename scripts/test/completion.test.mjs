import { mapLimitations, unsupportedSites } from "../lib/unsupported-sites.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { referenceObservations } from "../lib/reference-audit.mjs";
import { loadCompletion } from "../lib/completion-inputs.mjs";
import { evaluate, projectInventory, hash, verifyRun } from "../lib/completion.mjs";
import { STAGES } from "../lib/package-evidence.mjs";
import { BEHAVIORAL_DIMENSIONS } from "../lib/callable-domain-inventory.mjs";

const context = {
  candidate: hash("candidate"),
  recursive: new Set(["case"]),
  associations: new Map(),
  foundation: new Set(["boundary"]),
  adaptations: new Set(["file"]),
};
const task = { id: "M4/test", needs: [], acceptance: "Run a fixture" };
const run = {
  id: task.id,
  result: "passed",
  candidate: context.candidate,
  report: hash("report"),
  logHash: hash("log"),
  command: "fixture",
  reviewer: "fixture",
  failed: 0,
  skipped: 0,
  cases: ["case"],
  oracle: "4.6.1",
  platform: "x86_64-linux-gnu",
  glibc: "2.39",
  controls: "passed",
  remainingGaps: [],
};

test("reference fingerprints include non-callables and formal order independently of export order", () => {
  const fun = { name: "f", type: "closure", callable: true, formals: ["x", "y"] };
  const value = { name: "v", type: "integer", callable: false, formals: [] };
  const observe = (exports) =>
    referenceObservations([{ name: "pkg", exports }], [], [])["M0/reference"]["namespace/pkg"];
  const row = observe([fun, value]);
  assert.equal(row.nonCallable, 1);
  assert.deepEqual(observe([value, fun]), row);
  assert.notEqual(observe([{ ...fun, formals: ["y", "x"] }, value]).sha256, row.sha256);
  assert.notEqual(observe([fun, { ...value, type: "double" }]).sha256, row.sha256);
});

test("limitation scan finds Worker errors, aliases, helpers, diagnostics and expression markers", () => {
  const source = [
    "import { RUnsupportedFeatureError as Limit } from './errors.js';",
    "// new RUnsupportedFeatureError('NRU7000')",
    "const text = 'new RUnsupportedFeatureError()';",
    "const sample = { kind: 'UnsupportedExpression', feature: 'x' };",
    "new Limit(code); new Limit('NRU6001');",
    "new NativRError(",
    "  'NRU6194', 'process access');",
    "new Error(`Pattern ${name} is not supported.`);",
    "new Error('bad input');",
    "unsupported('form'); options.unsupported('message');",
    "throw invalidUrlUtf8();",
    "type Marker = { kind: 'UnsupportedExpression' };",
  ].join("\r\n");
  assert.deepEqual(
    unsupportedSites("source.ts", source).map(({ code, location }) => ({ code, location })),
    [
      { code: "expression", location: "source.ts:4:18" },
      { code: "dynamic", location: "source.ts:5:1" },
      { code: "NRU6001", location: "source.ts:5:18" },
      { code: "NRU6194", location: "source.ts:6:1" },
      { code: "diagnostic", location: "source.ts:8:1" },
      { code: "helper", location: "source.ts:10:1" },
      { code: "helper", location: "source.ts:10:22" },
      { code: "helper", location: "source.ts:11:7" },
    ],
  );
  assert.throws(() => unsupportedSites("broken.ts", "new RUnsupportedFeatureError("), /malformed/);
});

test("limitation routing survives line shifts and distinguishes operations sharing a code", () => {
  const file = "packages/runtime/src/io.ts";
  const source = [
    "function open(){throw new RUnsupportedFeatureError('NRU6100','open');}",
    "class Host { #read = () => { throw new NativRError('NRU6100','read'); }; }",
  ].join("\n");
  const rules = [
    {
      task: "M4/io-platform",
      review: "Check opening.",
      sites: [["runtime/io", "open", "NRU6100", 1]],
    },
    {
      task: "M7/adapters",
      review: "Check reading.",
      sites: [["runtime/io", "#read", "NRU6100", 1]],
    },
  ];
  const sites = unsupportedSites(file, "\n" + source);
  const limits = mapLimitations(sites, rules).get("NRU6100");
  assert.equal(limits.locations.length, 2);
  assert.ok(limits.locations[0].startsWith(file + ":2:"));
  assert.deepEqual(
    Object.values(limits.requiredMapping),
    rules.map((r) => r.task),
  );
  assert.deepEqual(
    Object.values(limits.reviews).map((r) => r.review),
    rules.map((r) => r.review),
  );
  assert.throws(() => mapLimitations(sites.slice(1), rules), /Stale limitation/);
  assert.throws(() => mapLimitations(sites, rules.slice(1)), /Unmapped limitation/);
  assert.throws(() => mapLimitations(sites, [...rules, rules[0]]), /duplicate limitation/);
  assert.throws(() => mapLimitations([...sites, sites[0]], rules), /Invalid limitation location/);
  assert.throws(
    () => mapLimitations([...sites, { ...sites[0], location: file + ":9:1" }], rules),
    /Unmapped limitation/,
  );
  const limit = { ...task, id: "M0/limit/NRU6100", ...limits };
  const targets = rules.map((r) => ({ ...task, id: r.task }));
  const proof = { ...run, id: limit.id, cases: limit.locations, mapping: limit.requiredMapping };
  assert.throws(() => evaluate([limit, targets[0]], context), /Invalid limitation destination/);
  assert.equal(evaluate([limit, ...targets], context)[0].state, "Ready");
  assert.doesNotThrow(() => evaluate([limit, ...targets], context, [proof]));
  const wrong = { ...proof, mapping: { ...proof.mapping, [limit.locations[0]]: targets[1].id } };
  assert.throws(() => evaluate([limit, ...targets], context, [wrong]), /missing limitation/);
});

test("each limitation site requires its own case and a valid M4–M8 destination", () => {
  const locations = ["a.ts:1:1", "a.ts:1:17"];
  const limit = { ...task, id: "M0/limit/helper", locations };
  const proof = {
    ...run,
    id: limit.id,
    cases: locations,
    mapping: Object.fromEntries(locations.map((x) => [x, task.id])),
  };
  const check = (patch) => evaluate([task, limit], context, [{ ...proof, ...patch }]);
  assert.doesNotThrow(() => check({}));
  assert.throws(() => check({ cases: locations.slice(1) }), /missing limitation/);
  assert.throws(() => check({ mapping: { [locations[0]]: task.id } }), /missing limitation/);
  for (const target of [limit.id, "M5/absent"]) {
    assert.throws(
      () => check({ mapping: { ...proof.mapping, [locations[0]]: target } }),
      /Invalid limitation/,
    );
  }
});

test("coverage of the actual frozen scope", async () => {
  const { tasks, inventory } = await loadCompletion(
    fileURLToPath(new URL("../../", import.meta.url)),
  );
  assert.equal(tasks.filter((t) => t.dimension).length, inventory.callables.length * 7);
  assert.equal(tasks.filter((t) => t.domain).length, 13);
  assert.equal(tasks.filter((t) => t.package).length, 25);
  assert.equal(tasks.filter((t) => /^M7\/[^/]+\//.test(t.id)).length, 9);
  assert.equal(tasks.filter((t) => t.id.startsWith("M5/export/")).length, 210);
  assert.equal(tasks.filter((t) => t.group).length, 10);
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const data = tasks.filter((t) => t.dataset);
  assert.equal(data.length, 108);
  assert.ok(data.every((t) => byId.get("M4/data").needs.includes(t.id)));
  assert.equal(byId.get("M5/data/state.abb").topic, "state");
  assert.equal(byId.get("M5/data/stack.x").topic, "stackloss");
  assert.equal(byId.get("M5/data/iris").registered, true);
  assert.equal(byId.get("M5/data/iris").topicDeclared, true);
  assert.equal(byId.get("M5/data/iris").state, "Pending");
  for (const id of ["M0/reference", "M0/data"]) {
    const target = byId.get(id);
    assert.equal(target.requiredCases.length, id === "M0/data" ? 108 : 12);
    assert.throws(
      () => verifyRun(target, { ...run, id, cases: target.requiredCases.slice(1) }, context),
      /incomplete reference/,
    );
    const proof = {
      ...run,
      id,
      cases: target.requiredCases,
      observations: target.requiredObservations,
      ...(id === "M0/data" ? { packageLicense: "Part of R 4.6.1" } : {}),
    };
    assert.doesNotThrow(() => verifyRun(target, proof, context));
    for (const observations of [undefined, {}, { ...proof.observations, [proof.cases[0]]: null }])
      assert.throws(
        () => verifyRun(target, { ...proof, observations }, context),
        /inconsistent reference/,
      );
    assert.throws(
      () => verifyRun(target, { ...proof, cases: [...proof.cases, "extra"] }, context),
      /inconsistent reference/,
    );
    if (id === "M0/data") {
      assert.throws(
        () => verifyRun(target, { ...proof, packageLicense: "" }, context),
        /inconsistent reference/,
      );
      for (const change of [
        { topic: "state.abb" },
        { loadedIdentically: false },
        { redistributionReview: "" },
      ]) {
        const observations = structuredClone(proof.observations);
        Object.assign(observations["datasets::state.abb"], change);
        assert.throws(
          () => verifyRun(target, { ...proof, observations }, context),
          /inconsistent reference/,
        );
      }
      assert.deepEqual(proof.observations["datasets::state.abb"], {
        topic: "state",
        loadedIdentically: true,
        redistributionReview: "M5/data/state.abb",
      });
    } else {
      const rows = Object.entries(proof.observations).filter(([name]) =>
        name.startsWith("namespace/"),
      );
      assert.equal(
        rows.reduce((count, [, row]) => count + row.exports, 0),
        2699,
      );
      assert.equal(proof.observations["syntax/1 ->> x"], "<<-");
      assert.equal(proof.observations["namespace/base"].exports, 1407);
    }
  }
  for (const name of ["grDevices::X11Font", "utils::nsl", "base::shell", "base::[<-"]) {
    assert.ok(byId.has("M5/" + name + "/identity"));
  }
  assert.deepEqual(
    inventory.callables.find((x) => x.binding === "grDevices::savePlot").reference.formals,
    ["filename", "type", "device"],
  );
});
test("dataset evidence requires registration, topic, provenance and recursive probes", () => {
  const id = "M5/data/iris";
  const row = { ...task, id, dataset: "iris", topicDeclared: true, registered: true };
  const proof = { ...run, id, provenance: "reviewed source record", probes: { case: id } };
  assert.doesNotThrow(() => verifyRun(row, proof, context));
  for (const patch of [
    { provenance: "" },
    { probes: { case: "M5/data/iris3" } },
    { controls: "failed" },
    { exception: "file" },
    { platform: "windows" },
  ])
    assert.throws(() => verifyRun(row, { ...proof, ...patch }, context));
  for (const patch of [{ registered: false }, { topicDeclared: false }])
    assert.throws(() => verifyRun({ ...row, ...patch }, proof, context));
});
test("dependencies, cycles, duplicates and unrecognized claims", () => {
  const dependent = { ...task, id: "M4/second", needs: [task.id] };
  assert.equal(evaluate([dependent, task], context)[0].state, "Pending");
  assert.equal(evaluate([dependent, task], context, [run])[0].state, "Ready");
  assert.throws(() => evaluate([task, task], context), /Duplicate/);
  assert.throws(() => evaluate([dependent], context), /Unknown/);
  assert.throws(() => evaluate([{ ...task, needs: [dependent.id] }, dependent], context), /cycle/);
  assert.throws(() => evaluate([{ ...task, automatic: false }], context, [run]), /automatic/);
  assert.throws(() => evaluate([task], context, [run, run]), /duplicate/);
});
test("manual completion, stale inputs, failures, skips and mismatched browser reports cannot pass", () => {
  assert.equal(evaluate([{ ...task, state: "Complete" }], context)[0].state, "Ready");
  for (const patch of [
    { candidate: hash("old") },
    { result: "failed" },
    { failed: 1 },
    { skipped: 1 },
    { cases: [] },
    { reviewer: "" },
    { logHash: null },
  ])
    assert.throws(() => evaluate([task], context, [{ ...run, ...patch }]));
  const browser = { ...task, id: "M7/Linux/WebKit" };
  assert.throws(
    () =>
      evaluate([browser], context, [{ ...run, id: browser.id, os: "Linux", engine: "Chromium" }]),
    /browser/,
  );
});
test("seven reviewed dimensions and separate domain evidence close a binding and domain", () => {
  const row = { binding: "base::foo", classification: { status: "assigned", domains: ["values"] } };
  const inventory = { callables: [row], domains: [{ id: "values" }] };
  const tasks = BEHAVIORAL_DIMENSIONS.map((d) => ({
    ...task,
    id: "M5/base::foo/" + d,
    binding: row.binding,
    registered: true,
    links: ["case"],
  }));
  tasks.push({ ...task, id: "M4/values", domain: "values" });
  const records = tasks.map((t) => ({ ...run, id: t.id }));
  const totals = (rows) => projectInventory(inventory, evaluate(tasks, context, rows)).totals;
  assert.deepEqual(totals(records), { incompleteDomains: 0, incompleteBindings: 0 });
  assert.deepEqual(totals(records.slice(1)), { incompleteDomains: 1, incompleteBindings: 1 });
  for (const patch of [
    { controls: "failed" },
    { oracle: "4.5.3" },
    { cases: ["unknown"] },
    { remainingGaps: ["aliasing"] },
  ])
    assert.throws(() => totals([{ ...records[0], ...patch }]));
});
test("exceptions require named adaptations and executable task-specific probes", () => {
  const missing = { ...task, binding: "base::fixture", registered: false };
  const exception = {
    ...run,
    exception: "file",
    justification: "virtual file access",
    cases: ["boundary"],
    probes: { boundary: task.id },
  };
  assert.equal(evaluate([missing], context, [exception])[0].state, "Complete");
  for (const patch of [
    { exception: "unknown" },
    { cases: ["unobserved"] },
    { probes: {} },
    { justification: "" },
  ])
    assert.throws(() => evaluate([missing], context, [{ ...exception, ...patch }]));
});
test("package pass requires all original stages and exact pins", () => {
  const p = {
    ...task,
    package: {
      status: "passing",
      tier: "P7",
      firstBlocker: null,
      sourceSha256: hash("source"),
      artifactSha256: hash("artifact"),
    },
  };
  const record = {
    ...run,
    originalRunner: true,
    source: p.package.sourceSha256,
    artifact: p.package.artifactSha256,
    dependencyClosure: hash("deps"),
    repeatable: true,
    completeInventory: true,
    stages: STAGES.map((id) => ({ id, status: "passed" })),
  };
  assert.equal(evaluate([p], context, [record])[0].state, "Complete");
  for (const patch of [
    { originalRunner: false },
    { artifact: hash("other") },
    { completeInventory: false },
    { stages: record.stages.slice(1) },
    { stages: record.stages.map((s) => ({ ...s, status: "unexecuted" })) },
  ])
    assert.throws(() => evaluate([p], context, [{ ...record, ...patch }]), /P7/);
  assert.throws(() => evaluate([{ ...p, hold: true }], context, [record]), /sealed/);
});
