# NativR development status

Baseline of 30 November 2026. The source reports semantic profile **0.526.0** and targets
browser-admissible GNU R **4.6.1**. The Worker-first API, R parser, evaluator, base library and
package tooling run selected workloads. Developer-preview release verification is open.
All five completion criteria for full compatibility remain open.

## What works and where to look

| Area | Current evidence and limits |
| --- | --- |
| Browser API and assets | The last Windows run passed 12 browser cases across Chromium, Firefox and WebKit before the latest fixes. See the [public API](docs/public-api.md) for session lifecycle, assets and options. |
| Language and runtime | The last complete foundation run passed 2,223 of 2,237 cases. Nine subsequent focused repairs passed. Full verification of the combined repairs is pending. |
| Numerical behavior | The runtime ships a correctly rounded elementary Wasm backend. Windows GNU R comparisons provide advisory evidence. The normative Linux oracle remains deferred. |
| Packaging | Packed declaration and consumer smoke checks passed at an earlier integration checkpoint. Repeat on this snapshot before release. |
| Resources and security | The Worker measured 740.8 KiB gzip against its 734 KiB limit. Browser host access is capability-gated. See the [security model](docs/security-model.md) and [platform adaptations](compatibility/profiles.json). |
| Local verification | The latest unit run had 4,286 passes, one failure in formatC spacing, and 97 skips. Hosted workflows and dependency bots are disabled. |

## Functionality by domain

All thirteen domains are partial. A binding can belong to several domains. The last column counts
bindings linked to recursive evidence. To inspect a particular function, look up its qualified
name in the [callable inventory](compatibility/callable-domain-inventory.json) for its runtime
classification, evidence and remaining gaps. The [capability manifest](docs/compatibility-manifest.json)
records the runtime surface. The [compatibility contract](docs/compatibility-contract.md) describes
the tested behavior.

| Domain | Assigned bindings | With recursive evidence |
| --- | ---: | ---: |
| Language syntax | 32 | 13 |
| Value types | 147 | 19 |
| Calls and promises | 164 | 57 |
| Environments | 203 | 20 |
| Vector semantics | 421 | 68 |
| Conditions | 27 | 17 |
| Object systems | 425 | 56 |
| Core namespaces | 452 | 3 |
| Numeric runtime | 302 | 12 |
| Data and time | 314 | 44 |
| I/O and platform | 212 | 10 |
| Package execution | 67 | 6 |
| Graphics | 229 | 0 |

## Support for pinned packages

Each row gives the highest recorded tier and the first blocker for promotion. P0 verifies archive
identity, P1 parsing, P2 loading, P3 attaching, P4 representative calls, P5 applicable examples,
P6 applicable tests, and P7 applicable package-check behavior. Observations span profiles.
The [corpus](compatibility/package-corpus.json) records each pin, partition and supporting report.

| Package | Tier | First recorded blocker |
| --- | --- | --- |
| pkgconfig | P5 | nested-tests-unverified |
| generics | P5 | test-execution-failed |
| withr | P4 | example-execution-failed |
| R6 | P5 | test-execution-failed |
| viridisLite | P4 | example-execution-failed |
| RColorBrewer | P4 | example-execution-failed |
| labeling | P5 | test-evidence-incomplete |
| assertthat | P4 | example-execution-failed |
| crayon | P4 | example-execution-failed |
| praise | P5 | test-execution-failed |
| prettyunits | P5 | test-execution-failed |
| evaluate | P4 | example-execution-failed |
| numDeriv | P6 | observation-mismatch |
| abind | P7 | Applicable checks passed for this pin |
| rprojroot | P5 | test-execution-failed |
| rstudioapi | P5 | test-evidence-incomplete |
| inline | P4 | example-execution-failed |
| rematch | P5 | nested-tests-unverified |
| whisker | P4 | example-execution-failed |
| zeallot | P4 | example-execution-failed |
| ini | P5 | test-execution-failed |
| cpp11 | P4 | example-execution-failed |
| otel | P4 | example-execution-failed |
| BH | P3 | representative-workload-unverified |
| Formula | P0 | Sealed holdout. Evaluation awaits separate authorization. |

## Work in dependency order

1. **Establish a green baseline.** Resolve the formatC unit discrepancy against pinned GNU R.
   Close the two graphics geometry cases, direct S4 slot aliasing, S3 group dispatch with NextMethod,
   and S4 vector Math and generic fallback. Reduce the Worker to its existing budget.
   Record fresh full unit, foundation, recursive oracle, browser and package smoke results together.
2. **Advance package support.** Reproduce first blockers on the pinned development and regression
   archives. Trace numDeriv output differences with deterministic inputs. Promote a package only
   when its applicable stages have complete inventories and passing evidence.
3. **Complete the language contract.** Classify the 1,306 pending bindings. For each domain cover
   ordinary and boundary values, errors, attributes, visibility, side effects and identity. Add
   recursive comparisons and causal controls or an executable platform exclusion where justified.
4. **Verify supported platforms.** Exercise the browser/OS matrix, resource limits, cancellation,
   graphics, locales, time zones and numerical tolerances. Run the normative Linux oracle and
   evaluate the sealed holdout when separately authorized.
5. **Qualify a release.** Test a fresh packaged consumer, declarations and shipped assets. Reconcile
   the API, capabilities, ledger and generated status with the exact tested revision. Sign off the
   limited preview or full target against its [published criteria](docs/gnu-r-compatibility.md).

## Continuing on another device

Use Node 24 and pnpm 11.17.0. From a new clone, run the following commands sequentially. The
elementary build fetches digest-pinned build inputs. The frozen install requires access to the
package registry or a populated cache.

```sh
pnpm install --frozen-lockfile
node scripts/build-elementary-wasm.mjs --fetch
pnpm check
pnpm conformance
pnpm pack:smoke -- --skip-build
```

Install the pinned Playwright browsers before running `pnpm test:e2e`. Use GNU R 4.6.1 only as a
black-box oracle for `pnpm conformance:r` and `pnpm conformance:r:v2`. Refresh this dated summary
from the [generated status](compatibility/status.json) and actual test runs after semantic changes.
Keep historical evidence and skips identifiable by profile.
