# NativR completion plan

Generated with `pnpm completion:report`. Profile **0.546.0** targets browser-admissible GNU R
**4.6.1**. The developer preview is an intermediate milestone. Publication requires separate
authorization.

**Open** · 20556 outstanding checks. Counts include classification and seven separate dimensions per
binding. They do not estimate effort.

See [tracking rules](docs/completion.md) and [current handoff](HANDOFF.md). Run
`pnpm completion:next` for actionable tasks or `pnpm completion:report --json` for every ID,
dependency, gap and evidence reference.

| Milestone                           | State   | Complete / total subtasks |
| ----------------------------------- | ------- | ------------------------- |
| M0 Freeze and audit the target      | Pending | 0 / 117                   |
| M1 Validate the completion tracker  | Pending | 0 / 2                     |
| M2 Reproduce the baseline           | Pending | 0 / 6                     |
| M3 Qualify the developer preview    | Pending | 0 / 3                     |
| M4 Close semantic domains           | Pending | 0 / 16                    |
| M5 Cover every binding and export   | Pending | 1367 / 21727              |
| M6 Run unchanged packages           | Pending | 0 / 32                    |
| M7 Verify supported platforms       | Pending | 0 / 12                    |
| M8 Qualify security and performance | Pending | 0 / 6                     |
| M9 Sign off the candidate           | Pending | 0 / 2                     |

## Engineering checklist

| ID                   | Acceptance                                                                                                                                                                                              | Needs                                               | State   |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | ------- |
| M0/reference         | Compare the seven namespace exports and signatures with the pinned Linux surface, including implicit operators and non-callables.                                                                       | —                                                   | Ready   |
| M0/limits            | Map every limitation in the contract, unsupported runtime path and open reviewer finding to a task or verified adaptation.                                                                              | —                                                   | Ready   |
| M0/data              | Inventory public datasets, availability and license gaps separately from namespace exports.                                                                                                             | —                                                   | Ready   |
| M1/tracker           | Pass tracker coverage, stale input, negative control and dependency tests on the candidate.                                                                                                             | —                                                   | Ready   |
| M1/controls          | Cover qualified, ambiguous, numeric and non-shadowable calls with causal controls on both interpreters.                                                                                                 | M1/tracker                                          | Pending |
| M2/source            | Establish a traceable revision and clean source digest preserving the supplied snapshot.                                                                                                                | —                                                   | Ready   |
| M2/build             | Rebuild grammar, elementary Wasm, packages and playground from frozen inputs on Node 24.14.0 and pnpm 11.17.0.                                                                                          | —                                                   | Ready   |
| M2/unit              | Complete verbose unit tests, account for opt-in suites separately and pass pnpm check.                                                                                                                  | M2/build                                            | Pending |
| M2/foundation        | Pass every checked-in and package-loader case on the final build.                                                                                                                                       | M2/build                                            | Pending |
| M2/live              | Pass flat and recursive GNU R comparisons, including formatC, S3, S4 and device geometry with platform-specific expectations.                                                                           | M7/oracle                                           | Pending |
| M2/corpus            | Repeat the 24 non-holdout pins, recording dependency hashes, achieved tiers and first blockers.                                                                                                         | M6/capture                                          | Pending |
| M3/consumer          | Pass strict declarations, packed runtime consumer, browser build and package-tools CLI smoke.                                                                                                           | M2/build                                            | Pending |
| M3/worker            | Verify Worker startup, evaluation, interruption, reset, disposal and offline assets in three engines.                                                                                                   | M2/build                                            | Pending |
| M3/preview           | Reconcile supported examples, API, manifest and documented limitations on the verified preview.                                                                                                         | M2, M3/consumer, M3/worker, M8/security, M8/budgets | Pending |
| M4/diagnostics       | Reproduce R8–R10 findings for namespace unloading, permissions, invalid bytes, package resource limits, formatting and condition call attribution.                                                      | —                                                   | Ready   |
| M4/data              | Source datasets independently with provenance, licensing and shape/value/identity tests.                                                                                                                | M0/data and all public datasets                     | Pending |
| M4/fixtures          | Exercise independent syntax, example, serialization, namespace and package-check fixtures including malformed input and recovery.                                                                       | —                                                   | Ready   |
| M5/extensions        | Separate internal methods and extensions from public core exports, including API-only and shape-only registrations.                                                                                     | —                                                   | Ready   |
| M6/history           | Reconcile Formula 1.2-6 P5 history in RFC-0003 and profile 0.326 with current P0 metadata. Record exposure and separate authorization before changing its partition.                                    | —                                                   | Ready   |
| M6/capture           | Extend abind and numDeriv repeatable evidence capture to every eligible pin and validate archive and artifact hashes.                                                                                   | M2/build                                            | Pending |
| M6/native            | Audit original dependency closures, license terms and required Wasm routines, typed values, memory ownership and safe failures.                                                                         | —                                                   | Ready   |
| M6/nested            | Verify nested execution and original framework identity, rejecting assisted-runner promotion.                                                                                                           | M6/native                                           | Pending |
| M6/checker           | Prove all 15 stage rules against owned R CMD check fixtures, including documentation, manual, data and vignettes.                                                                                       | M6/capture                                          | Pending |
| M6/repeat            | Resolve numDeriv RNG, repeatability and output order before evaluating numerical deviations.                                                                                                            | M6/capture                                          | Pending |
| M6/headers           | Define and run a portable representative workload for BH including build evidence.                                                                                                                      | M6/native                                           | Pending |
| M7/oracle            | After separate authorization verify GNU R 4.6.1 on Ubuntu 24.04 x86_64 with recorded glibc and reference host.                                                                                          | M2/build                                            | Pending |
| M7/math              | Independently validate correctly rounded real and complex results and every claimed libm deviation.                                                                                                     | M7/oracle                                           | Pending |
| M7/adapters          | Exercise every platform adaptation, locale, time zone, font, device and host capability boundary.                                                                                                       | —                                                   | Ready   |
| M8/security          | Pass CSP, dependency boundaries, isolation, no ambient host access, offline and adversarial resource checks.                                                                                            | M2/build                                            | Pending |
| M8/recovery          | Verify byte accounting, nested values, malformed input and interruption/recovery within limits.                                                                                                         | M2/build                                            | Pending |
| M8/budgets           | Check all four unchanged size ceilings and record aggregate startup assets.                                                                                                                             | M2/build                                            | Pending |
| M8/thresholds        | Freeze reviewed latency and memory thresholds for the existing benchmark workloads before qualification.                                                                                                | —                                                   | Ready   |
| M8/performance       | Measure startup, cancellation, memory and package workload regressions across nine environments.                                                                                                        | M8/thresholds, M7                                   | Pending |
| M8/licenses          | Review dependencies, provenance and redistribution notices for every shipped asset.                                                                                                                     | —                                                   | Ready   |
| M9/agreement         | Reconcile API, contracts, capability manifest, inventory, package tiers, documentation and generated reports.                                                                                           | M0, M1, M2, M3, M4, M5, M6, M7, M8                  | Pending |
| M9/review            | Independently review all five criteria and archive one reproducible candidate with all required suites passing.                                                                                         | M9/agreement                                        | Pending |
| M7/Linux/Chromium    | Pass Worker, package, graphics, isolation and recovery tests on Chromium / Linux                                                                                                                        | M2/build                                            | Pending |
| M7/Linux/Firefox     | Pass Worker, package, graphics, isolation and recovery tests on Firefox / Linux                                                                                                                         | M2/build                                            | Pending |
| M7/Linux/WebKit      | Pass Worker, package, graphics, isolation and recovery tests on WebKit / Linux                                                                                                                          | M2/build                                            | Pending |
| M7/Windows/Chromium  | Pass Worker, package, graphics, isolation and recovery tests on Chromium / Windows                                                                                                                      | M2/build                                            | Pending |
| M7/Windows/Firefox   | Pass Worker, package, graphics, isolation and recovery tests on Firefox / Windows                                                                                                                       | M2/build                                            | Pending |
| M7/Windows/WebKit    | Pass Worker, package, graphics, isolation and recovery tests on WebKit / Windows                                                                                                                        | M2/build                                            | Pending |
| M7/macOS/Chromium    | Pass Worker, package, graphics, isolation and recovery tests on Chromium / macOS                                                                                                                        | M2/build                                            | Pending |
| M7/macOS/Firefox     | Pass Worker, package, graphics, isolation and recovery tests on Firefox / macOS                                                                                                                         | M2/build                                            | Pending |
| M7/macOS/WebKit      | Pass Worker, package, graphics, isolation and recovery tests on WebKit / macOS                                                                                                                          | M2/build                                            | Pending |
| M4/language-syntax   | Every GNU R expression and assignment form normalizes without losing semantics.                                                                                                                         | M1/controls and assigned dimensions                 | Pending |
| M4/value-types       | NULL, logical, integer, double, complex, character, raw, list, pairlist, expression, symbol, language, environment, closure, builtin/special, promise, external pointer, weak reference, and S4 shapes. | M1/controls and assigned dimensions                 | Pending |
| M4/calls-promises    | Exact/partial/positional matching, missing arguments, dots, defaults, lazy forcing, quote/eval, substitute/match.call, and visibility.                                                                  | M1/controls and assigned dimensions                 | Pending |
| M4/environments      | Lexical lookup, superassignment, locks, active bindings, namespaces, search path, and parent manipulation.                                                                                              | M1/controls and assigned dimensions                 | Pending |
| M4/vector-semantics  | Coercion, recycling, names/attributes, NA/NaN/Inf, indexing, replacement, and dispatch across every atomic/list type.                                                                                   | M1/controls and assigned dimensions                 | Pending |
| M4/conditions        | Errors, warnings, messages, handlers, restarts, calls, traceback, and warning policy.                                                                                                                   | M1/controls and assigned dimensions                 | Pending |
| M4/object-systems    | Full S3/group generics, S4 classes/generics/method selection/slots, and compatible external object packages.                                                                                            | M1/controls and assigned dimensions                 | Pending |
| M4/core-namespaces   | Behavioral coverage for base, stats, methods, utils, grDevices, graphics, and datasets.                                                                                                                 | M1/controls and assigned dimensions                 | Pending |
| M4/numeric-runtime   | Complex arithmetic, special functions, linear algebra, FFT, distributions, optimizers, integration, and deterministic tolerances.                                                                       | M1/controls and assigned dimensions                 | Pending |
| M4/data-time         | Factors, frames, arrays, time zones, locales, encodings, connections, serialization, and native data formats.                                                                                           | M1/controls and assigned dimensions                 | Pending |
| M4/io-platform       | Files, URLs, compression, processes, environment variables, capabilities, and browser-safe host adapters.                                                                                               | M1/controls and assigned dimensions                 | Pending |
| M4/package-execution | Namespace loading, lazy data, S3/S4 registration, bytecode-equivalent semantics, package resources, and R CMD check behavior.                                                                           | M1/controls and assigned dimensions                 | Pending |
| M4/graphics          | Devices, graphics state, base graphics, colors, fonts, and browser rendering equivalence.                                                                                                               | M1/controls and assigned dimensions                 | Pending |

## Explicit runtime limits

The source scan found 473 sites for limitation review. The
[mapping](compatibility/limitation-mapping.json) assigns review questions and destination tasks.
Review each group with `pnpm completion:report --json` for file locations. This scan supplements the
contract audit.

| Marker              | Sites | State |
| ------------------- | ----- | ----- |
| M0/limit/NRU6130    | 38    | Ready |
| M0/limit/NRU6132    | 7     | Ready |
| M0/limit/NRU6131    | 7     | Ready |
| M0/limit/NRU6199    | 2     | Ready |
| M0/limit/NRU6258    | 1     | Ready |
| M0/limit/NRU6151    | 2     | Ready |
| M0/limit/NRU6101    | 2     | Ready |
| M0/limit/NRU6193    | 1     | Ready |
| M0/limit/NRU6222    | 2     | Ready |
| M0/limit/expression | 17    | Ready |
| M0/limit/NRU6218    | 2     | Ready |
| M0/limit/diagnostic | 33    | Ready |
| M0/limit/NRU6208    | 4     | Ready |
| M0/limit/NRU6181    | 14    | Ready |
| M0/limit/NRU6168    | 1     | Ready |
| M0/limit/NRU6183    | 1     | Ready |
| M0/limit/NRU6209    | 2     | Ready |
| M0/limit/NRU6206    | 12    | Ready |
| M0/limit/NRU6197    | 14    | Ready |
| M0/limit/NRU6201    | 7     | Ready |
| M0/limit/NRU6203    | 4     | Ready |
| M0/limit/NRU6182    | 2     | Ready |
| M0/limit/NRU6202    | 5     | Ready |
| M0/limit/NRU6180    | 5     | Ready |
| M0/limit/NRU6192    | 29    | Ready |
| M0/limit/NRU6256    | 2     | Ready |
| M0/limit/NRU6173    | 1     | Ready |
| M0/limit/NRU6174    | 1     | Ready |
| M0/limit/NRU6175    | 1     | Ready |
| M0/limit/NRU6191    | 3     | Ready |
| M0/limit/NRU6169    | 2     | Ready |
| M0/limit/NRU6170    | 7     | Ready |
| M0/limit/NRU6171    | 5     | Ready |
| M0/limit/NRU6172    | 1     | Ready |
| M0/limit/NRU6178    | 6     | Ready |
| M0/limit/NRU6149    | 6     | Ready |
| M0/limit/NRU6137    | 3     | Ready |
| M0/limit/NRU6133    | 3     | Ready |
| M0/limit/NRU6134    | 4     | Ready |
| M0/limit/helper     | 23    | Ready |
| M0/limit/NRU6150    | 2     | Ready |
| M0/limit/NRU6260    | 1     | Ready |
| M0/limit/NRU6204    | 7     | Ready |
| M0/limit/NRU6250    | 2     | Ready |
| M0/limit/NRU6120    | 2     | Ready |
| M0/limit/NRU6156    | 2     | Ready |
| M0/limit/NRU6254    | 1     | Ready |
| M0/limit/NRU6103    | 1     | Ready |
| M0/limit/NRU6160    | 1     | Ready |
| M0/limit/NRU6251    | 1     | Ready |
| M0/limit/NRU6166    | 2     | Ready |
| M0/limit/NRU6143    | 4     | Ready |
| M0/limit/NRU6144    | 2     | Ready |
| M0/limit/NRU6255    | 2     | Ready |
| M0/limit/NRU6184    | 2     | Ready |
| M0/limit/NRU6186    | 1     | Ready |
| M0/limit/NRU6187    | 1     | Ready |
| M0/limit/NRU6188    | 2     | Ready |
| M0/limit/NRU6189    | 1     | Ready |
| M0/limit/NRU6142    | 9     | Ready |
| M0/limit/NRU6194    | 3     | Ready |
| M0/limit/NRU6146    | 2     | Ready |
| M0/limit/NRU6237    | 4     | Ready |
| M0/limit/NRU6195    | 6     | Ready |
| M0/limit/NRU6162    | 17    | Ready |
| M0/limit/NRU6167    | 3     | Ready |
| M0/limit/NRU6161    | 1     | Ready |
| M0/limit/NRU6163    | 4     | Ready |
| M0/limit/NRU6164    | 3     | Ready |
| M0/limit/NRU6165    | 5     | Ready |
| M0/limit/NRU6159    | 1     | Ready |
| M0/limit/NRU6211    | 1     | Ready |
| M0/limit/NRU6207    | 9     | Ready |
| M0/limit/NRU6213    | 1     | Ready |
| M0/limit/NRU6210    | 13    | Ready |
| M0/limit/NRU6212    | 1     | Ready |
| M0/limit/NRU6153    | 6     | Ready |
| M0/limit/NRU6154    | 2     | Ready |
| M0/limit/NRU6155    | 2     | Ready |
| M0/limit/NRU6220    | 2     | Ready |
| M0/limit/NRU6107    | 1     | Ready |
| M0/limit/NRU6221    | 2     | Ready |
| M0/limit/NRU6214    | 1     | Ready |
| M0/limit/NRU6152    | 1     | Ready |
| M0/limit/NRU6118    | 1     | Ready |
| M0/limit/NRU6140    | 2     | Ready |
| M0/limit/NRU6135    | 1     | Ready |
| M0/limit/NRU6117    | 1     | Ready |
| M0/limit/NRU6119    | 1     | Ready |
| M0/limit/NRU6230    | 1     | Ready |
| M0/limit/NRU6113    | 2     | Ready |
| M0/limit/NRU6257    | 4     | Ready |
| M0/limit/NRU6141    | 1     | Ready |
| M0/limit/NRU6121    | 1     | Ready |
| M0/limit/NRU6148    | 1     | Ready |
| M0/limit/NRU6136    | 4     | Ready |
| M0/limit/NRU6240    | 2     | Ready |
| M0/limit/NRU6215    | 1     | Ready |
| M0/limit/NRU6147    | 2     | Ready |
| M0/limit/NRU6312    | 2     | Ready |
| M0/limit/NRU6002    | 1     | Ready |
| M0/limit/NRU6003    | 4     | Ready |
| M0/limit/NRU6004    | 1     | Ready |
| M0/limit/NRU6145    | 5     | Ready |
| M0/limit/NRU6313    | 3     | Ready |
| M0/limit/NRU6196    | 2     | Ready |
| M0/limit/NRU6176    | 3     | Ready |
| M0/limit/NRU6190    | 1     | Ready |
| M0/limit/NRU6177    | 1     | Ready |
| M0/limit/NRU6205    | 1     | Ready |
| M0/limit/NRU6290    | 1     | Ready |
| M0/limit/NRU6310    | 1     | Ready |
| M0/limit/NRU6311    | 2     | Ready |
| M0/limit/NRU6001    | 1     | Ready |

## Semantic coverage

1309 unclassified bindings, 1254 reference bindings without exact registrations, 142 additional
registrations. Review [binding declarations](compatibility/callable-domain-inventory.json) alongside
run evidence. Assigned domains overlap.

| Domain             | Assigned | Causal links declared | Completion |
| ------------------ | -------- | --------------------- | ---------- |
| Language syntax    | 32       | 13                    | incomplete |
| Value types        | 148      | 23                    | incomplete |
| Calls and promises | 166      | 59                    | incomplete |
| Environments       | 204      | 20                    | incomplete |
| Vector semantics   | 427      | 73                    | incomplete |
| Conditions         | 27       | 17                    | incomplete |
| Object systems     | 431      | 63                    | incomplete |
| Core namespaces    | 453      | 9                     | incomplete |
| Numeric runtime    | 310      | 23                    | incomplete |
| Data and time      | 315      | 46                    | incomplete |
| I/O and platform   | 212      | 10                    | incomplete |
| Package execution  | 68       | 6                     | incomplete |
| Graphics           | 229      | 5                     | incomplete |

## Public datasets

The Linux data catalog contains 108 public objects. NativR declares 43 of them. Each needs value,
attribute, loading and redistribution evidence. See `pnpm completion:report --json` for object and
topic names.

## Pinned packages

All 25 pins require P7 on one candidate. Historical tiers are leads. A sealed holdout requires a
separately authorized corpus revision.

| Task            | Version    | Recorded tier | First blocker                                               | Candidate state |
| --------------- | ---------- | ------------- | ----------------------------------------------------------- | --------------- |
| M6/pkgconfig    | 2.0.3      | P5            | nested-tests-unverified                                     | Pending         |
| M6/generics     | 0.1.4      | P5            | test-execution-failed                                       | Pending         |
| M6/withr        | 3.0.3      | P4            | example-execution-failed                                    | Pending         |
| M6/R6           | 2.6.1      | P5            | test-execution-failed                                       | Pending         |
| M6/viridisLite  | 0.4.3      | P4            | example-execution-failed                                    | Pending         |
| M6/RColorBrewer | 1.1-3      | P4            | example-execution-failed                                    | Pending         |
| M6/labeling     | 0.4.3      | P5            | test-evidence-incomplete                                    | Pending         |
| M6/assertthat   | 0.2.1      | P4            | example-execution-failed                                    | Pending         |
| M6/crayon       | 1.5.3      | P4            | example-execution-failed                                    | Pending         |
| M6/praise       | 1.0.0      | P5            | test-execution-failed                                       | Pending         |
| M6/prettyunits  | 1.2.0      | P5            | test-execution-failed                                       | Pending         |
| M6/evaluate     | 1.0.5      | P4            | example-execution-failed                                    | Pending         |
| M6/numDeriv     | 2016.8-1.1 | P6            | observation-mismatch                                        | Pending         |
| M6/abind        | 1.4-8      | P7            | M6/checker                                                  | Pending         |
| M6/rprojroot    | 2.1.1      | P5            | test-execution-failed                                       | Pending         |
| M6/rstudioapi   | 0.19.0     | P5            | test-evidence-incomplete                                    | Pending         |
| M6/inline       | 0.3.21     | P4            | example-execution-failed                                    | Pending         |
| M6/rematch      | 2.0.0      | P5            | nested-tests-unverified                                     | Pending         |
| M6/whisker      | 0.4.1      | P4            | example-execution-failed                                    | Pending         |
| M6/zeallot      | 0.2.0      | P4            | example-execution-failed                                    | Pending         |
| M6/ini          | 0.3.1      | P5            | test-execution-failed                                       | Pending         |
| M6/cpp11        | 0.5.5      | P4            | example-execution-failed                                    | Pending         |
| M6/otel         | 0.2.0      | P4            | example-execution-failed                                    | Pending         |
| M6/BH           | 1.90.0-1   | P3            | representative-workload-unverified                          | Pending         |
| M6/Formula      | 1.2-6      | P0            | Requires separate holdout authorization and corpus revision | Blocked         |
