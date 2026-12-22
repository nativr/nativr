# Completion contract

The [dashboard](../PROJECT_PLAN.md) tracks full browser-admissible GNU R 4.6.1 compatibility. The
[five requirements](gnu-r-compatibility.md#completion-evidence) are cumulative. M3 is an
intermediate preview. M4 and M5 cover the domains and inventoried surface, M4/fixtures and M6 cover
the clean-room corpus, M7 and M8 cover platforms, and M9 requires independent sign-off and agreement
across the release candidate. Publishing and future R targets are separate decisions.

## Linux reference and datasets

Run `LC_ALL=C node scripts/collect-r-surface.mjs --check-linux` with GNU R 4.6.1 on x86-64 Linux.
The collector honors `NATIVR_RSCRIPT`. Use `--linux` to regenerate the
[delta](../compatibility/gnu-r/linux-audit.json) after investigating drift. It records public
interface differences, parsed call heads and the object-to-topic catalog exposed by `data()`. The
Windows snapshot stays intact. The callable inventory uses Linux signatures for shared names and
retains both platforms' unique exports. Its surface digest covers this combined input. The separate
name coverage report continues to describe the Windows snapshot.

Generate the redacted M0/reference and M0/data log from the checkout being reviewed. Both commands
check the Linux delta. Capture also requires a warning-free run, the glibc version reported by R and
a stable candidate digest across the probe.

```sh
mkdir -p .tmp/reference
LC_ALL=C node scripts/collect-r-surface.mjs --capture-linux > .tmp/reference/linux.txt
sha256sum .tmp/reference/linux.txt
```

The log records the seven namespace counts, non-callable counts, hashes of the sorted export records
including formal names, and the five parsed call heads. The collector compares those observations
with the Linux surface reconstructed from the baseline and delta. The tracker checks the exact
observations and case IDs again at admission.

The data catalog is separate because `getNamespaceExports("datasets")` is empty. GNU R loads each of
the 91 topics into a fresh environment and checks the names and equality of the 108 objects against
the attached package. Only the object and topic names, verification status, outstanding rights
review IDs and package license field enter the log. The package license field alone does not
establish redistribution rights for any individual object. Each M5/data task shows the declared
object and autoload topic. Review redistribution rights and record a source reference in
`provenance`. Map each recursive case ID to the task ID in `probes`. Verify loading, values,
attributes and identity before review. Registration alone supplies no behavioral credit. M4/data
depends on all these checks.

## Maintaining the backlog

Edit [scope](../compatibility/completion-scope.json) to add a stable task ID, acceptance criterion
and prerequisite IDs. Keep the 25 frozen names, versions and archive digests fixed. The first digit
after M is the milestone and default priority. Required work discovered during implementation
belongs in this cycle. Record active task IDs in
[completion-evidence.json](../compatibility/completion-evidence.json). Never mark completion
manually. The tracker generates binding, export, domain, package and platform tasks from their own
inventories. A qualified name may belong to several domains. Registration and classification alone
cannot close a behavioral requirement.

- Run `pnpm completion:next` for the first actionable tasks in priority order.
- Run `pnpm completion:report --json` to inspect all tasks, blockers, declarations, dependencies,
  evidence references and the candidate digest. Use `pnpm completion:next --json` for the full
  queue.
- After updating inputs run `pnpm inventory:render`, `pnpm status:render` and
  `pnpm completion:report` in order. Update the handoff after verified milestones.
- Run `pnpm completion:test` and `pnpm completion:check` to validate the tracker and generated
  files. Run `pnpm completion:gate` for release qualification. This must fail while work remains.

Pending means a prerequisite is open. Ready and In Progress refer to available work. Blocked
identifies a known obstacle. Verification Required includes registered behavior without sufficient
evidence. Complete requires all dependencies and admissible evidence. Assignment tasks close
automatically when annotated. Every group requires all its children. M9 depends on M0 through M8.

## Limitation inventory

The M0/limit tasks track individual TypeScript source locations as `file:line:column` with one-based
positions. The scan includes explicit NRU error codes across constructors, dynamic
`RUnsupportedFeatureError` uses, calls to the `unsupported` and `invalidUrlUtf8` helpers, object
literals with an `UnsupportedExpression` marker and error constructors with literal messages that
mention unsupported or unimplemented behavior. A helper and its callers can expose distinct
constraints, and a code can refer to unrelated behaviors in different modules.

The [mapping](../compatibility/limitation-mapping.json) groups sites by the behavior to check. Each
entry lists the module relative to `packages/<package>/src` with the package name prefixed, the
enclosing operation, the marker and the number of occurrences. The tracker resolves these entries to
current source positions. When adding or removing a marker, update the matching group after checking
the enclosing operation. Moving a function within its file preserves the assignment. The candidate
digest covers both the source and the mapping.

Use `pnpm completion:report --json` for per-location review questions and destinations. Run
`node scripts/completion.mjs capture-limits > .tmp/reference/limits.txt` to capture the
reconciliation after creating the directory. A passing capture establishes that each scanned
location maps to one declared M4–M8 task and the expected counts agree. Before admitting it,
independently verify every assignment against the source at that candidate. The capture grants no
automatic credit, leaves the destination tasks open and does not cover the separate M0/limits audit.

Review each location against the relevant public contract. Some markers represent internal
placeholders or errors that GNU R also raises. Keep those in the audit and map each to a task with a
behavioral check. Separately inspect the compatibility contract, reviewer findings, computed
messages, indirect calls and silent fallbacks. The scan alone cannot establish that all limitations
are known.

## Evidence admission

The version 2 evidence index lists reviewed report digests. Each report lives at
`compatibility/completion-runs/<digest>.json`. Its name is the lowercase SHA-256 of UTF-8
`JSON.stringify(report)` after parsing. Store a nonempty redacted run log beside it as
`<logHash>.txt` using SHA-256 of its exact bytes. Keep raw third-party code and sensitive paths out
of both files. The log is a redacted JSON capture with candidate, command, exitCode zero and the
same results array. Each report records the candidate digest from the JSON dashboard, command,
reviewer, logHash and a results array. Each result has one task id, result equal to passed, failed
and skipped both zero, and unique nonempty cases. Include all required cases for that task. A
reviewer must inspect the log, verify the build and case identities, and confirm coverage and the
absence of unreported skips before adding the digest. Hash checks detect drift. They cannot
establish that an attestation is truthful. Move superseded reports out of the active index when
inputs change. Historical evidence stays available without current credit.

Extra fields and rejection examples are executable in
[tracker tests](../scripts/test/completion.test.mjs).

- M0 limitation reviews list source locations in cases and provide a mapping from each location to
  its M4–M8 task ID. Review the contract separately for limitations without an explicit
  unsupported-feature error.
- Differential runs identify oracle 4.6.1, platform x86_64-linux-gnu and glibc. Semantic results
  require applicable recursive cases with passing controls and empty remainingGaps. Review ordinary,
  boundary, error, attribute, visibility, side-effect and identity behavior separately. Close a
  dimension with no observable effect by demonstrating its absence. A platform exception needs the
  exact documented adaptation surface, justification and executable probes keyed by case ID.
- Each browser result identifies the matching os and engine. All nine combinations must pass.
- Package evidence must cover every stage from the original runner with unchanged dependency
  closure, repeatable inputs, matching digests, complete inventories and proof for inapplicability.
  Use RFC-0008. Assisted-runner observations have no promotion credit. Review safe Wasm or explicit
  adapter support for required native dependencies before admission. Missing support remains open.

## Holdout history

The current corpus reserves Formula 1.2-6 at P0. The
[compatibility ledger](gnu-r-compatibility.md#profile-0326-formula-compatibility-evidence) and
[RFC-0003](rfcs/0003-pure-r-package-corpus.md) record prior P5 exposure of that version. Treat it as
previously exposed for claims of independence. This historical evidence earns no current tier
promotion. Keep the pin sealed until separately authorized, record a corpus revision before
evaluation and retain the same 25-package P7 target. Select a fresh blind holdout next cycle.
