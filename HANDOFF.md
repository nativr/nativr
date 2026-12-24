# NativR development status

The standing design decision is [RFC 0009](docs/rfcs/0009-bootstrapping.md). Build higher-level
library behavior in R on shared primitives and measure progress with unchanged programs and
packages. Use the base closure module for further standard library work.

Linux snapshot of 24 December 2026. The source reports semantic profile **0.549.0** and targets
browser-admissible GNU R **4.6.1**. The Worker-first API, R parser, evaluator, base library and
package tooling run selected workloads. Developer-preview release verification is open. All five
completion criteria for full compatibility remain open.

## Profile 0.549.0

[Data-frame replacement](docs/compatibility-contract.md#data-frame-replacement-and-value-promotion-in-profile-05490)
has one generator-based implementation in `packages/runtime/src/data-frame-subset.ts`. Number text
is shared from `packages/runtime/src/number-text.ts`.

Continue with these gaps, starting with wrong results that raise no error:

- Model terms: `(a + b)^2` and `%in%` are not expanded. An interaction without its main effect drops
  a level in `lm()` and `model.matrix()`. `lm(cbind(y1, y2) ~ x)` fits only the first response.
  Ordered factors use treatment contrasts.
- `unique()` and `duplicated()` on data frames give wrong rows in some frames.
- `summary(<factor>)` returns quantiles, and `summary()` prints too many digits.
- `c(<POSIXct>, <Date>)` stores days as seconds. `rbind()` flattens matrix columns.
- S4 methods set on `head`, `summary`, `c`, `exp` and the `Arith` and `Math` groups are ignored or
  fail.
- User S3 methods for `split()` and the `Math` group are not called.
- `smooth.spline(spar=)` smooths less than GNU R. `lambda` for a given `spar` is too small by a
  factor that depends on the data.
- A new column made while no row is selected, as in `d[FALSE, "l"] <- list()`, should fail.

Then missing behavior that stops ordinary programs:

- The formula interface of `aggregate()` and `split()`, `is.na(NULL)`, and unary minus on a frame.
- `predict()` intervals, `weights` in `model.frame()`, and `print()` of `anova()` results.
- Time zones other than UTC and GMT, `cut(<Date>)`, `quarters()`, and `diff()` of POSIXlt.
- Missing functions: `relevel`, `stack`, `reshape`, `reformulate`, `rowsum`, `max.col`, `strtoi`,
  `existsMethod`, `removeMethod`, `wilcox.test`, `fisher.test`, `shapiro.test`, and fitting with
  `loess()`.
- Printing list columns, matrix columns, list matrices, `by()` results and `ts` objects.
- Reading data-frame cells one at a time rebuilds the row names on every read, and `split()` is
  quadratic in the number of groups.
- S4 classes containing `list` lack `.Data`.

## Profile 0.547.0

[Subscripts and array cells](docs/compatibility-contract.md#subscripts-and-array-cells-in-profile-05470)
share argument routing across syntax and direct calls. Compare `m[j=1,i=2]` on a matrix and a data
frame. Check `[[<-` with whole vectors in list and pairlist arrays, including nested targets.
Continue with data-frame missing arguments, partial matching and shape after pairlist deletion.
Track a failed write through a partial match. With `x <- list(alpha=list(answer=1))`,
`x[["al",exact=FALSE]]$answer <- 5` raises an improper subscript count. GNU R leaves the inner
answer at 5 when unshared and at 1 when aliased with `y <- x`. NativR retains 1 in both cases.
Regenerate the candidate audit captures for independent review. Keep the Formula holdout sealed.

## Profile 0.546.0

[Native pipe substitution](docs/compatibility-contract.md#native-pipe-substitution-in-profile-05460)
moves `|>` expansion into normalization. Earlier evaluation forced unused arguments and rejected
named and extraction placeholders. Keep the concrete token stream for source tools. Use the parser's
token identities to distinguish bare underscores from quoted names. The evaluator still accepts
directly supplied pipe ASTs. Invalid source pipes now fail during parsing with NRP1001.

Continue reviewing language syntax and replacement paths, especially the pairlist and named
subscript cases in the evaluator. Reconcile the limitation mapping when an explicit guard changes
and regenerate the two M0 captures on the candidate for independent review. Keep the Formula holdout
sealed.

## Profile 0.545.0

[Real power rounding](docs/compatibility-contract.md#real-power-rounding-in-profile-05450) fixes the
remaining repeatable `tests/trig01.R` difference in unchanged numDeriv. The earlier trace observed
only Wasm calls. Cubes and fourth powers bypassed the kernel even for large bases. Compare
`x^3 - x*x*x` for `x <- 100.001 - 300` and signed inputs near 11. Preserve the successive products
below magnitude 11 and use the session power kernel for larger magnitudes.

The Linux diagnostic rerun matched 8/11 observations. The Hessian sine discrepancy persists and the
other two outputs include nonrepeatable timings. Keep the raw observations and package tier intact.
The [Linux reference capture](docs/completion.md#linux-reference-and-datasets) checks 2,699 exports,
five parsed heads and 108 public objects across 91 topics. Regenerate the log on the exact candidate
before independent review. M0/reference and M0/data remain open pending admission.

The [limitation inventory](docs/completion.md#limitation-inventory) now includes Worker errors,
helper calls, syntax markers and other diagnostics. All 475 locations have proposed destinations and
review questions. Use `node scripts/completion.mjs capture-limits` to reconcile them against the
current source. Mapping evidence awaits independent review. Continue with the contract review,
platform-dependent output and RFC 0007 deviation handling. Keep the Formula holdout sealed.

## Profile 0.544.0

[Logarithmic axes and SVG clipping](docs/compatibility-contract.md#logarithmic-axes-and-svg-clipping-in-profile-05440)
cover default file axes, explicit ticks, logarithmic windows and recorded axis state. Keep tick
values in data units until drawing. The SVG renderer applies clipping only to data layers from
`plot.default()`, `points()` and `lines()`. More primitives, non-SVG clipping, layout changes during
replay and cross-device fidelity remain open. Use the integration geometry checks and the live
oracle cases together.

The unchanged development corpus run matched 10/10 abind observations and 7/11 numDeriv
observations. The
[Linux diagnostic](compatibility/package-check-evidence/numDeriv-linux-0.544.0.json) isolates the
repeatable Hessian difference to one scalar sine input. Replay the direct comparison with
`python3 scripts/elementary/verify-linux-sine.py` after building with the pinned Rscript and Linux
MPFR available. The raw package comparison still fails. No tier change was made.

Next reduce `tests/trig01.R` using black-box values. All 96 distinct scalar Wasm calls observed
there matched the Linux oracle on identical arguments. Investigate arithmetic, aggregation and
complex operations before classifying the remaining difference. Keep nonrepeatable timing output
separate and the Formula holdout sealed.

## Profile 0.543.0

[Polynomial roots and gamma derivatives](docs/compatibility-contract.md#polynomial-roots-and-gamma-derivatives-in-profile-05430)
cover exact repeated factors, stable quadratic roots, primitive Math dispatch and positive overflow
boundaries. The old R recurrence hit NRL4001 on `sum(digamma(1:10000))`. The shared gamma primitive
now runs a bounded scalar recurrence per element. Keep the default limits. For `polyroot()`,
preserve the exact division check before splitting repeated factors. Further work includes
high-degree convergence, root ordering, and tightly clustered roots without an exact common factor.

Continue with logarithmic graphics axes, clipping and replay, then the pinned development corpus.
Keep the Formula holdout sealed.

## Profile 0.542.0

[Rank tests, tables and linear models](docs/compatibility-contract.md#rank-tests-tables-and-linear-models-in-profile-05420)
cover the default rank-test transitions, degenerate margins and selected likelihood boundaries. The
old permutation matrix exhausted the step limit at eight observations and Kendall convolution at 25.
Keep the resource guards. The private distribution kernel in `cor-test.ts` now counts permutations
and the R closure chooses tails. Use `scripts/r-spearman-oracle.R` with the pinned oracle to
reproduce the approximation fit. Extreme Kendall tails differ at roundoff scale.

Continue with repeated polynomial roots, gamma derivatives and logarithmic graphics axes. Track
large tied rank samples, empty GLMs, model extraction and additional offset and weight combinations.
Keep the package corpus partitions separate and the Formula holdout sealed.

## Profile 0.541.0

[Row labels and nested display](docs/compatibility-contract.md#row-labels-and-nested-display-in-profile-05410)
cover automatic and explicit integer labels, grouped structure output and merge metadata. Keep
`.row_names_info()`, attribute access, matrix labels, identity and serialization aligned. Inspect
`packages/runtime/src/values.ts` and `packages/runtime/src/subset.ts` when adding frame operations.
Width-sensitive formatting and further factor alignment remain open. Continue with rank tests and
degenerate table summaries, then weighted likelihoods and numerical edge cases.

## Profile 0.540.0

The [Linux audit](compatibility/gnu-r/linux-audit.json) compares the seven public namespaces with
the Windows snapshot. Run `LC_ALL=C node scripts/collect-r-surface.mjs --check-linux` with the
pinned Rscript. The completion inventory preserves Windows obligations and adds nine Linux
callables. It tracks all 108 dataset objects separately. Only 43 are declared. Verify each loading
topic, object and redistribution record before claiming completion.

The catalog test loads each topic in a fresh evaluation. All 35 topics yielded the same 43 object
names as GNU R in batches of four. A single `vapply` over the full catalog hit the default
evaluation step limit (NRL4001). Preserve the guard and measure that workload separately. The
[provenance ledger](docs/core-data-provenance.md) flags three missing source reviews.

Grouped loading and index labels now cover the `stackloss` and `state` families. The public catalog
and namespace audit still need reviewed M0 evidence. Continue with the preview steps below,
beginning with row names and nested display.

## Profile 0.539.0 on 21 December 2026

The [contract](docs/compatibility-contract.md#oracle-and-runtime-alignment-in-profile-05390) records
the live-oracle fixes and graphics boundaries. The model chunk preloads during startup. The
foundation suite now exercises the source modules under Vitest as well as the built entry through
`pnpm conformance`. Keep the two comparisons aligned through `scripts/lib/conformance-values.mjs`.
Run both live oracle commands with the pinned Rscript. The two Unicode rendering fixtures also need
the C.UTF-8 locale.

For clean source tests, build the pinned Wasm with `node scripts/build-elementary-wasm.mjs --fetch`
before running Vitest. The foundation suite reads its output directly in `.tmp/elementary`. The
Linux, macOS and Windows CI jobs prepare this asset before testing.

The opt-in external package tests now resolve versions from `compatibility/package-corpus.json` and
check archive SHA-256 before loading. Set `NATIVR_TEST_ARCHIVE_DIR` to an existing directory of
pinned tarballs to run offline. Otherwise, the tests try the source URL and then the CRAN archive
for moved releases. The holdout is excluded.

### Verification of profile 0.539.0

- `pnpm check` passed with 6,637 tests and 98 skips. Coverage passed the existing gates with 86.66%
  lines, 85.34% statements, 92.25% functions and 73.58% branches. The coverage run used four workers
  and a 60-second test timeout. The standard check used the repository defaults.
- All 2,348 checked-in cases, 2,256 live GNU R 4.6.1 cases and 889 recursive comparisons passed. The
  flat run also reports 69 browser-only cases separately. The site build and all 22 single-worker
  Chromium and Firefox tests passed.
- Worker entry gzip fell from 729.5 to 695.3 KiB. In a local Node 24 inline smoke measurement with
  pinned assets, initialization took 1,701 ms for the first session and 905–1,016 ms across five
  subsequent sessions. Fitting `lm(mpg ~ wt, mtcars)` took 9 ms then 2 ms. After disposal and forced
  garbage collection, heap use was 18–19 MiB and process RSS ranged from 151 to 189 MiB. Browser
  performance needs separate measurement.
- The local evidence runner validated stable reports for abind (10/10 matches) and numDeriv (7/11
  matches, two nonrepeatable observations). The first mismatch remains `tests/hessian01.R`. Run
  evidence after the build finishes with no concurrent typecheck or build. Both source and dist
  hashes are checked. This advisory run changes no package tiers.

### Next steps for the preview

1. Exercise data frame row names, merging, formatting and nested display against R.
2. Extend rank tests, table edge cases, weighted likelihoods, root finding and special functions.
3. Extend file-device logarithmic axes, clipping and display-list replay.
4. Rerun the pinned package corpus and investigate the first differing numDeriv observations before
   claiming any additional package tier. Keep the holdout separate.
5. Verify the showcase, offline diagnostics and packed package before release qualification.

## Profile 0.538.0 on 21 December 2026

See the
[contract](docs/compatibility-contract.md#file-graphics-statistical-methods-and-display-in-profile-05380)
for the 23 new oracle cases and bounded semantics. The nonlinear least-squares chunk loads during
startup. File graphics now use margins, titles and default linear axes. SVG replays legends through
the vector renderer. The showcase has a Graphics tab and 27 examples. Its growth example displays
the virtual SVG as an image.

The bootstrap now accepts closure ownership metadata for stats and graphics. The new closures cover
model likelihood and AIC, Poisson probabilities, table summaries and display, stem plots, months,
rank tests, polynomial roots, gamma derivatives and script termination. Other changes cover virtual
classes, numeric groups, the sleep dataset, p-values, nested structure display and decimal marks in
numeric coercion.

### Verification of profile 0.538.0

- `pnpm check` passed all stages. Vitest passed 4,312 tests with 98 skipped. The Worker measures
  729.5 KiB gzip against the 734.0 KiB limit.
- `pnpm conformance` passed all 2,338 checked-in cases.
- `pnpm showcase:check` matched GNU R 4.6.1 for all 27 examples.
- After `pnpm site:build`, all 22 Chromium and Firefox tests passed with one worker.

### Next steps

1. Extend rank-test evidence beyond the small permutation regime and improve stem grouping.
2. Test degenerate tables, multiple roots and logarithmic file axes against the black-box oracle.
3. Continue the remaining profile 0.535.0 backlog. Keep live-oracle installation issues separate
   from runtime regressions.

## Profile 0.537.0 and the public site on 18 December 2026

This profile adds a public showcase on GitHub Pages and closes the gaps its examples exposed. See
the
[contract section](docs/compatibility-contract.md#model-printing-tables-ordered-factors-and-s4-messages-in-profile-05370)
for the semantics and the seven new foundation cases. In summary:

- Comparisons on ordered factors follow level order (`Ops.ordered`, an R closure).
- S3 `Ops` methods see the operator as their call, so `sys.call()`, `match.call()` and
  `substitute()` work inside them.
- Tables print with one shared cell width, as R's `print.table()` does.
- `stats::printCoefmat()` was a stub that printed the raw matrix. Its body is now R, evaluated by
  the stats builtin, with R's rounding, p-values, stars and legend.
- `print.lm()`, `print.summary.lm()` and `print.logLik()` are new R closures. `summary(lm(...))` now
  prints exactly as R does.
- `setClass()` returns invisibly, and validity errors use R's wording.

The site lives in `apps/showcase`, a Vite app that imports only `@nativr/nativr`. It has 26 examples
in `apps/showcase/src/examples.json`. `pnpm showcase:check` runs each through the built runtime and,
with `NATIVR_RSCRIPT` set, compares stdout and stderr with GNU R byte for byte. `pnpm site:build`
assembles `site/` after `pnpm build`: the showcase at the root and the playground at `/playground/`.
The playground's Vite base is now `./` so one build works at either path.
`.github/workflows/pages.yml` builds the site, runs `tests/e2e/showcase.spec.ts` and deploys. It
runs after each successful Release run and on manual dispatch. The browser workflow builds the site
too, so the showcase spec runs on every pull request.

The site also has a blog at `/blog/`. `scripts/build-blog.mjs` renders it from the fragments and
`posts.json` in `apps/showcase/blog/`, with a full-text RSS feed at `/blog/feed.xml` for R-bloggers.
Every R code block in a post shows GNU R output that NativR matches; regenerate the output from GNU
R when a post changes.

Plots are left out of the showcase on purpose. The `svg()` and `png()` file devices draw without
margins or axes, and `svg()` cannot replay `legend()` (`NRU6212`).

### Verification of profile 0.537.0

- `pnpm check` passed every stage. Vitest: 4,310 passed and 98 skipped across 197 files.
  Conformance: 2,315 checked-in cases, seven of them new.
- `NATIVR_E2E_SKIP_BUILD=1 pnpm test:e2e --workers=1` passed all 20 Chromium and Firefox tests after
  `pnpm site:build`.
- `pnpm showcase:check` with the R oracle: 26 of 26 examples match GNU R 4.6.1.
- `tests/e2e/showcase.spec.ts`: 10 of 10 passed in Chromium and Firefox against `site/` served under
  `/nativr/`.
- The Worker is at **733.4 KiB of 734.0 KiB** gzip. The next Worker addition must first move a
  domain into a preloaded chunk, as `chisq.test()` and factor analysis were.

### Next steps

1. Base graphics file devices need the plot layout model: margins, axes, titles in the margins, and
   `legend()` replay in `svg()`. Then add a Graphics category back to the showcase.
2. `logLik()` for `lm` fits, `AIC()`, `ppois()`, `stem()`, `isVirtualClass()` and `months()` for
   `Date` are missing. Printing `ftable()` and `summary()` of a table also fail.
3. Nested lists in `str()` print `list of 1` instead of R's `List of 1` block.
4. The `sleep` dataset is missing, `t.test()` with a formula rejects a numeric two-level group
   (`mpg ~ am`), and `format.pval()` prints `0.2` where R prints `2e-01` when the other values in
   the vector need scientific notation.
5. Continue with next steps 1 to 4 of profile 0.536.0 below.

## Profile 0.536.0 on 17 December 2026

This profile makes error text and printed output that package examples show match R. See the
[contract section](docs/compatibility-contract.md#error-text-test-printing-and-numeric-display-in-profile-05360)
for the semantics and the seven new foundation cases. In summary:

- `try()` names the signalling call, wraps long messages and keeps visibility. Subsetting, Math and
  `eigen()` errors use R's messages.
- `format.pval()` moved from TypeScript to an R closure, and `print.htest()` was added. `t.test()`
  confidence intervals no longer subtract `mu`, which was a real numeric bug.
- `capture.output()` prints through `print()`, so methods apply.
- Complex vectors print with shared real and imaginary columns, and `options(OutDec)` applies to
  printing.
- `chisq.test()` moved into a preloaded chunk, as factor analysis did, so the Worker has room again.

The working tree was also consolidated. `/srv/storage/nativr` is now the git checkout and builds in
place, and the former Linux copy, GitHub clone and log folders beside it were removed.

withr's examples now match R in more places. Its `with_options` example matches once `OutDec`
prints. Of the remaining withr mismatches, some are host-environment warnings from the oracle
(`LC_ALL=C` language, locales that cannot be set). Others are known adaptations: temporary paths and
the `EUR` currency symbol. `defer.Rd` still needs exit finalizers when the script ends, and
`quit()`.

### Verification of profile 0.536.0

- `node scripts/run-conformance.mjs`: 2,308 of 2,308 checked-in cases passed. Foundation has 2,285
  entries, seven of them new.
- `pnpm check` passed every stage. Vitest: 4,310 passed and 98 skipped across 197 files, after the
  bootstrap source hash was updated. The Worker is at **731.6 KiB of 734.0 KiB**.
- `NATIVR_E2E_SKIP_BUILD=1 pnpm test:e2e --workers=1` passed the 10 Chromium and Firefox tests.
- `node scripts/run-r-conformance-v2.mjs` passed 887 of 891. The four failures are the same
  oracle-installation cases as before.
- Ledger order matters: build, `capabilities:render`, then `compatibility:report` (it reads the
  manifest), then `inventory:render`, `status:render` and `completion:report`.

### Next steps

1. `as.character()`, `paste()` and `toString()` ignore `OutDec`. R applies it there too.
2. Spearman and Kendall `cor.test()` stop with `NRU6202`. Add the rank-test path in R.
3. `polyroot()`, `digamma()`, `trigamma()` and `quit()` are missing. `D()` can emit `digamma`.
4. Continue with next steps 1 to 5 of profile 0.535.0 below.

## Profile 0.535.0 on 17 December 2026

Profile 0.534.0 was merged to GitHub `main` as `8a473b3` (pull request #1), and profile 0.535.0 as
`e9b7d81` (pull request #2). GitHub Actions is disabled on the repository, so no CI ran there.

This profile closes next steps 2 and 3 of profile 0.534.0 and the date-time printing domain. See the
[contract section](docs/compatibility-contract.md#callbacks-deparse-printing-and-date-time-arithmetic-in-profile-05350)
for the semantics and the 19 new foundation cases. In summary:

- `packages/base/src/callback-frames.ts` builds the callback frame and GNU R call (for example
  `FUN(X[[i]], ...)`) that `lapply`, `sapply`, `vapply`, `apply`, `outer`, `Reduce` and `mapply`
  pass to `invokeLazy`. The parallel `mclapply` path keeps the 0.534.0 `do.call`-style call.
- `deparse()`, `dput()` and `print()` of values go through `deparseAstLines` and the
  `embeddedValueAst` display. `formatNumber` in `packages/runtime/src/language.ts` writes 15
  significant digits, and scalar complex and raw constants have compact forms in
  `language-deparse.ts`.
- `encodeString()` and the escapes for printed strings share `packages/base/src/r-string-escape.ts`.
  Printing pads by display width and lists ordinary attributes (`withPrintedAttributes`).
- The `Date`, `POSIXct` and `difftime` S3 methods, `format.factor` and `print.noquote` are 24
  independently authored R closures in `packages/base/src/base-closures.ts`. Session startup charges
  one evaluation step per closure.
- Several tests had pinned behavior that GNU R does not have, such as `deparse(1:2)` as `c(1L, 2L)`,
  `NA_double_`, `dput()` of functions failing, and `c()` on a difftime keeping character arguments.
  They now assert R's output.

### Verification of profile 0.535.0

- `node scripts/run-conformance.mjs`: 2,301 of 2,301 checked-in cases passed. Foundation has 2,278
  entries, 19 of them new.
- `node scripts/run-r-conformance-v2.mjs` with the 4.6.1 oracle passed 887 of 891. The four failures
  are the same oracle-installation cases listed under profile 0.534.0.
- `pnpm check` passed every stage:
  - Vitest: 4,310 passed and 98 skipped across 197 files.
  - The build, then 26 bootstrap cases and four bundled diagnostics in each mode.
  - The manifest, status and name-coverage checks, and the audit of 46 browser files.
  - All four size limits. The Worker is at **733.8 KiB of 734.0 KiB**, so new code must go into a
    preloaded chunk, as factor analysis did in 0.534.0.
- `NATIVR_E2E_SKIP_BUILD=1 pnpm test:e2e --workers=1` passed the 10 Chromium and Firefox tests.
  WebKit still cannot start on this host.
- The ledgers were regenerated after a fresh build. `capabilities:render` reads the built bundle, so
  build before rendering or the profile version stays stale.

### Next steps

1. Decide on the bitmap device signatures. Then run the four host-specific cases on the reference
   host.
2. Bring `str()` output to GNU R's form. It differs for most objects, including dates.
3. Add `summary.Date`, `utils::methods()` and `.row_names_info`. Fix factor justification in
   `format.data.frame()`, `data.frame(row.names = <integer>)` storing character row names, and
   `merge()` attribute order.
4. A complex element with only one missing part deparses as `NA_complex_`, because the value keeps
   one missing flag per element.
5. Continue the earlier package backlog. Start with the repeatable numDeriv `tests/hessian01.R`
   output.
6. Release 0.2.0 of `@nativr/nativr` and 0.1.0 of `@nativr/package-tools` are published on npm.
   0.2.0 went out through the Release workflow with npm trusted publishing and provenance.

## Profile 0.534.0 on 17 December 2026

GitHub `nativr/nativr` held one commit (`f21bd60`, profile 0.526.0). This snapshot still has no Git
metadata. Profile 0.534.0 is proposed to GitHub as a branch and pull request. Nothing is merged or
published.

The work closed 13 of the 17 recursive GNU R 4.6.1 failures listed under profile 0.533.0. Each fix
targets a shared cause. See the
[contract section](docs/compatibility-contract.md#shared-coercion-condition-and-dispatch-corrections-in-profile-05340)
for the semantics and the 12 new foundation cases. In summary:

- `seq()` character endpoints and `as.numeric` share `parseRNumber` in
  `packages/base/src/r-number.ts`.
- Deferred warnings honor `RWarning.call` (parsed into the condition call), `classes` and
  `condition` in `#signalRecordedWarnings`.
- The new `observeConditions` invocation primitive lets builtins record conditions in signal order.
  The `tools::assertError` and `assertWarning` builtins use it.
- `NextMethod()` into an internal default no longer unclasses the object. A scoped
  `#internalDefaults` marker suppresses re-dispatch instead.
- Binary Ops dispatch sets `.Method` per operand.
- Builtin-invoked closures get a `do.call`-style call (`callbackCall`), so `match.call()` and
  `sys.call()` work in callbacks.
- `as.character()` of language objects, `as.list()` of pairlists and formulas, data frame
  replacement attribute order, `regexec()` metadata, lazy `range(na.rm)` and the `mclapply`
  signature were also corrected.

The Worker exceeded its 734 KiB gzip limit by 0.8 KiB after these changes. The factor analysis
implementation now ships as a preloaded chunk (`factor-analysis-specs.ts` injects runtime helpers,
as `clustering-specs.ts` does). The Worker measured 731.0 KiB.

### Toolchain on this host

The default shell has Node 20, no pnpm and R 4.5.3. Source `~/.cache/nativr-toolchains/env.sh` for
Node 24.14.0, a `pnpm` 11.17.0 wrapper and `NATIVR_RSCRIPT` pointing to a GNU R 4.6.1 oracle
extracted from the Ubuntu 24.04 `r-base-core` package. `/srv/storage/nativr` is the single working
tree: the git checkout, its frozen Linux install (pnpm store in `.pnpm-store`), the pinned
elementary Wasm under `.tmp/elementary` and scratch logs under `.tmp/logs`. Build and test there in
place. Helper scripts in `~/.cache/nativr-toolchains/bin` are `nr-build` (package bundle),
`nr-case ID[,ID]` (build plus focused oracle cases), `nr-eval 'code'` and `r461 'code'`.

### Verification of profile 0.534.0

- `node scripts/run-conformance.mjs`: 2,284 of 2,284 checked-in cases passed (2,272 before plus 12
  new).
- `node scripts/run-r-conformance-v2.mjs` with the 4.6.1 oracle passed 885 of 889. It passed 872
  before.
- The four remaining failures come from how the local oracle was installed:
  - `recursive-lapack-version-library-and-binding-contract`: the system OpenBLAS and LAPACK 3.12.0.
  - `recursive-pcre-config-unicode-jit-stack-contract`: the PCRE2 JIT is enabled.
  - `recursive-reference-class-call-super-contract`: the recommended `codetools` package is missing,
    so R prints an extra message.
  - `recursive-tiff-browser-device-lifecycle-formals-and-header-contract`: the oracle has the Unix
    `tiff()` signature, while NativR exposes the Windows-shaped bitmap device signatures.
- Installing `codetools` into the local oracle was not done in this session. Rerun these four on the
  reference host (GitHub Actions ubuntu-24.04 with `r-lib/actions/setup-r`) before changing
  anything.
- Whether `png`, `jpeg`, `bmp` and `tiff` should move to the Linux signatures is an open platform
  profile decision. It would change existing checked-in cases and integration tests.
- `pnpm check` ran serially without interruption and passed every stage in 46 minutes:
  - Vitest: 4,310 passed and 98 skipped across 197 files.
  - The build, then 26 bootstrap cases and four bundled diagnostics in each mode.
  - The project tests, manifest and status checks, and the audit of 46 browser files.
  - All four size limits, with the Worker at 731.0 KiB of 734.0 KiB.
- `NATIVR_E2E_SKIP_BUILD=1 pnpm test:e2e --workers=1` passed the 10 Chromium and Firefox tests.
  WebKit did not start on this host because system libraries such as `libevent-2.1` are missing, and
  `pw_run.sh` ignores `LD_LIBRARY_PATH`. Rerun WebKit on a host with the Playwright dependencies
  installed.

### Next steps

1. Decide on the bitmap device signatures. Then run the four host-specific cases on the reference
   host.
2. `lapply`-family callbacks report the closure value as the call head. GNU R reports
   `FUN(X[[i]], ...)`. Passing that call from `lapply`, `sapply`, `vapply` and `mapply` would close
   that remaining reflection gap.
3. `encodeString` is missing from base. It turned up while authoring cases.
4. Continue the earlier package backlog. Start with the repeatable numDeriv `tests/hessian01.R`
   output.

## Profile 0.533.0 on 16 December 2026

The build and package probes used tracker fingerprint
`f172cfbd9e6e5352b261fcb8d7ddf44556cdc66f54f911e811bd181f09729757`. The final observer and
documentation update has fingerprint
`4116951ea2f2ee57823ad3f1d79099aef4b45103b947daecf0eb4e6339c9736d`. The snapshot has no Git history.
The current local preview is under `.tmp/preview-0.533.0`. It contains the built playground, both
npm tarballs and two projects. No publication or version change to the npm packages was made.

The unchanged `setMethod` recursive case exposed text leaking through `suppressMessages`. A generic
promotion now signals a message condition through the same handler path as ordinary messages. The
new foundation case checks the classes, restart and subsequent method call. The recursive harness
now evaluates the case one environment below the global environment in both runtimes. This removes
the observer's private warning list from the environment chain of captured closures. Keep the two
captured-closure cases and the ordered warning controls together when testing it.

Four bundled diagnostics caught public keys that the production Worker minifier renamed. Keep error
details outside the property mangling list. All 26 bootstrap cases and the four diagnostics passed
in each mode. The Worker is 751,481 bytes gzip, just 135 bytes below its limit. The static app cache
now handles an Origin header on module requests when the verified install request omitted it. The
project browser test stops its own server, verifies the origin is down, then opens a new page and
reruns the local project.

### Reproduction and package evidence

Use Node 24 and pnpm 11.17.0. Use a separate checkout for `pnpm check` when testing the built Worker
concurrently. TypeScript and the production build write to the same distribution directory. After a
full build and with a separate GNU R 4.6.1 oracle, run the following checks.

```sh
export NATIVR_PROJECT_ARCHIVES="$PWD/.tmp/handoff/pkgsrc"
export NATIVR_DBI_ARCHIVE=/path/to/DBI_1.4.0.tar.gz
export NATIVR_RSCRIPT=/path/to/4.6.1/Rscript
pnpm bootstrap:check
pnpm project:test
pnpm conformance:r:v2 --bootstrap-dist packages/nativr/dist
pnpm --silent corpus:examples "$NATIVR_PROJECT_ARCHIVES"
pnpm --silent corpus:tests "$NATIVR_PROJECT_ARCHIVES"
pnpm package:check --package abind --source "$NATIVR_PROJECT_ARCHIVES/abind_1.4-8.tar.gz" \
  --oracle-repeat --output /tmp/abind-report.json
NATIVR_E2E_SKIP_BUILD=1 pnpm test:e2e --workers=1
```

The packer accepts `exportClasses` and `importMethodsFrom`, which the existing runtime already
handles. A live repository install using index SHA-256
`2de1aacae550c7f127a18a7afe8011e98012f1c2ef7f4bfb7505d68194bfcf59` loaded DBI 1.4.0. Its 59 runnable
example topics completed. The index changed during verification. The installer rejected the changed
index under the old pin. Use the checked source archive SHA-256
`c7ecd8c0e14fa8aa6db2973d5a6068a58bb45f0a5a4cb8c8fcbbbba6d0c62791` for replay. The same files,
artifact and lock were obtained from the verified archive. The SQL quoting example exercises S4
dispatch without a database. Separately, installing archived DBI 1.3.0 alongside `withr` advanced
the blocked example to missing `RSQLite`. Neither DBI version was added to the corpus.

The corpus commands check every development and regression pin before starting a Worker.
`corpus:tests` runs direct scripts in fresh working directories, restores and verifies raw fixtures
and records the first blocker without logging script bodies. The two ZIP fixtures in `rprojroot` now
mount intact. Package preflight identified native compilation requirements for `testthat` and ten
dependencies. Do not substitute the assisted runner or infer nested test coverage from a completed
driver. Keep Formula sealed and the recorded tiers unchanged.

GNU R 4.6.1 ran separately as a black-box oracle. The 26 recursive bootstrap cases and nine focused
recursive controls passed. Flat checks passed for the 25 base closures, omitted drop, the S4
handler, formatC padding and S4 vector Math. The packed consumer, declarations, CLI, Worker project,
browser audit and four bundle size checks passed.

### Verification and remaining blockers

All 2,272 checked-in cases passed. The project and fixture checks passed 21 tests and the package
oracle passed 12. The offline app archive matches all 48 integrity pins. Project import, rollback,
clean reset and rerun with the server stopped passed in Chromium, Firefox and WebKit. The final
browser run passed all 15 tests in 4.4 minutes. WebKit exceeded the 120-second limit on the required
examples under heavy load. It passed with the original limit in the isolated five-test rerun and
again in the complete run (1.6 minutes for that test).

The serial `pnpm check` was interrupted during Vitest after lint, type checks and grammar build. The
suite resumed as a fresh `pnpm test --fileParallelism --maxWorkers=5` run with 4,311 passes, 97
skips and no failures. The production build and remaining checks passed separately. Run the
uninterrupted serial gate again before release sign-off.

The first full recursive comparison passed 871 of 889 cases. One failure was in observation. Reading
an active binding ran the function it was supposed to inspect. The observer now records the active
flag and null edge before reading ordinary bindings. The existing assertion and binding shadow
control passed. The second run across eight partitions passed 872 of 889 with no missing
observations. The other 17 mismatches were unchanged. See
`.tmp/preview-0.533.0/recursive-summary.json` for all failing IDs. Run `pnpm conformance:r:v2` with
the external 4.6.1 oracle. Use `NATIVR_ORACLE_CASE=recursive-seq-character-endpoint-contract` to
isolate the missing coercion warning. Check its message and call before changing shared coercion.
Other failures include callback call frames, formula handling, caught errors, attribute order, regex
metadata, condition calls, graphics and host library configuration. Preserve the original exact
comparisons.

Across 24 verified pins, 18 packages completed all runnable examples, two had none and four stopped
after partial execution or before the first example. A total of 127 topics completed. Five packages
completed all 15 direct test scripts between them. Fourteen drivers stopped at missing `testthat`
and five packages had no direct scripts. The inventory counted 147 nested R files separately. Keep
execution, saved output checks and live oracle agreement separate.

The repeated package comparisons in `package-comparisons.json` matched 10 of 10 observations for
abind. numDeriv completed seven scripts and four examples with seven matches in total. Investigate
the repeatable `tests/hessian01.R` numerical output first. Separate timing and host output from
numeric differences. All six evaluate examples ran with output differences. One of two rprojroot
examples matched. Neither package's direct driver got past `testthat`.

## Previous profile 0.532.0 on 16 December 2026

Start with the [local project walkthrough](README.md#run-a-local-project-in-the-playground) and the
[public API](docs/public-api.md#local-projects). After `pnpm build`, the package-tools `project`
command bundles an entry script, selected files, verified artifacts and their lock. `openProject`
verifies the bundle before opening a Worker. Runs restore the original files and bindings. The
playground can save its application assets offline. Users select the project again when reopening
the app. A failed import preserves the previous project.

Use `--package PATH` for local inputs and `--install NAME` to opt into repository resolution on the
build host. The project test uses a simulated repository with the two unchanged pinned archives,
then removes it before execution. The live DBI install is covered above.

The [R library](packages/base/src/base-closures.ts) has seven closures. Profile 0.531 added
`Filter`, `Position` and `Find` and corrected `match.fun(..., descend = FALSE)` diagnostics for
non-callable bindings. Profile 0.532 adds `loadNamespace`. The previous evaluator fallback could
return the base namespace for an unknown name. Unknown namespaces now fail. An omitted third
data-frame subscript now uses the default `drop` behavior. This closed the missing-argument error in
the unchanged `evaluate` examples.

Use these checks with the local archive directory after a full build.

```sh
export NATIVR_PROJECT_ARCHIVES="$PWD/.tmp/handoff/pkgsrc"
NATIVR_BOOTSTRAP_NUMDERIV="$NATIVR_PROJECT_ARCHIVES/numDeriv_2016.8-1.1.tar.gz" \
  pnpm exec vitest run packages/nativr/test/base-bootstrap.test.ts
pnpm bootstrap:check
pnpm project:test
pnpm corpus:examples "$NATIVR_PROJECT_ARCHIVES"
```

The last command verifies all development and regression source and artifact pins before the first
Worker starts. It prints one JSON record per package with dependency digests and the first blocker.
It exits nonzero on a failed workload. The Formula holdout stays sealed. All 24 packages loaded and
attached. Eighteen completed their runnable examples, including all six `evaluate` topics. `BH` and
`pkgconfig` had no examples. There were 127 completed topics, including four in `withr` before its
first blocker. These are execution diagnostics. The recorded P0–P7 tiers still require independent
evidence and are unchanged.

| Package     | First blocked topic         | Cause                                                  |
| ----------- | --------------------------- | ------------------------------------------------------ |
| withr       | `man/with_db_connection.Rd` | `NRE2210` for absent DBI                               |
| viridisLite | `man/viridis.Rd`            | `NRE2221` for absent ggplot2                           |
| cpp11       | `man/cpp_register.Rd`       | `NRE2300` for missing brio, cli, decor, desc and glue  |
| inline      | `man/cfunction.Rd`          | `NRU6194` requires an explicit host command capability |

### Verification of profile 0.532.0

The workspace and Linux build had the same completion tracker fingerprint
`7bcf10478bb58c6ce544c6f2a53aabd66820f53ff57bf9ee158ffb10bd1aa34a`. This snapshot has no Git
metadata. Builds used Node 24.14.0 and pnpm 11.17.0 in an isolated Linux copy to preserve the
supplied dependencies.

- `pnpm conformance` passed 2,271 cases. `pnpm bootstrap:check` passed 26 cases in each mode. Both
  new recursive comparisons and all 26 bootstrap comparisons passed with advisory R 4.5.3. GNU R
  4.6.1 remains the required target.
- Separate Vitest runs covered all 197 files with 4,310 passes and 97 skips. Four disjoint
  partitions covered all 572 integration tests. The totals include only the latest results for the
  package tools and Worker suites. A stalled Worker startup now terminates cleanly, including a
  failed replacement after cancellation or timeout. The serial `pnpm check` later passed with the
  same totals.
- The flat R runner evaluates each case in a fresh environment. The previous
  `base-closure-lookup-bound-value` case assumed a global binding. It now supplies an explicit
  caller and shadows the value with a different local binding. The 25 flat base-closure cases and
  the missing-drop case all passed with advisory R 4.5.3.
- All 12 project, offline-cache and local script checks passed with the optional archive inputs. The
  packed CLI, strict declarations, consumer build and packed Worker project check passed with cached
  dependencies and install scripts disabled. All four size checks and the audit of 44 browser
  JavaScript files passed. The Worker is close to its 734 KiB gzip limit.
- `pnpm test:e2e` hit loopback `EPERM` before the browser tests ran. Firefox with routed assets and
  rewritten Worker import URLs ran the example twice, reset it, rejected a bad import and recovered.
  A separate simulated service worker lifecycle used Firefox CacheStorage to serve the root and all
  48 offline assets. Real registration and offline navigation still need the Playwright run on
  Chromium, Firefox and WebKit.

Keep host compilation outside the default browser profile. Do not promote examples to P5 based on
execution without comparison.

## Default R library and local scripts on 14 December 2026

Profile 0.530.0 installs [independent R closures](packages/base/src/base-closures.ts) for
`identity`, `force` and `Negate` at startup and reset in both execution modes. The duplicate
TypeScript implementations and opt-in build switch have been removed. The namespace registry and
capability manifest include the R exports. Startup rejects collisions before publication. A missing
`x` in `identity()` or `force()` now uses the ordinary closure error code `NRE2006`.

After building, run `pnpm bootstrap:check` and
`pnpm run:r --package examples/r-scripts/thresholds examples/r-scripts/setup.R examples/r-scripts/report.R`.
The latter prints 4 and 10. The Node host passes the selected local packages and scripts to a single
inline session. Run `node scripts/test/run-r.test.mjs` to check directory loading, verified artifact
loading, tamper rejection, cross-file closure capture and incomplete syntax. The pinned
`numDeriv_2016.8-1.1.tar.gz` workload is enabled by setting `NATIVR_BOOTSTRAP_NUMDERIV` to its
absolute path when running `packages/nativr/test/base-bootstrap.test.ts`.

The new default passed 2,252 conformance cases, 16 bootstrap tests including the unchanged numDeriv
gradients, 205 related tests, three integration checks and three local script tests. The extracted
npm package passed all 11 bootstrap probes inline and in the unmodified Worker using a Node
transport adapter, plus 13 Worker regression probes. A clean offline installation compiled and ran a
TypeScript consumer with explicit local Wasm assets. A normal Node process cannot fetch
browser-relative Wasm files directly.

Both new recursive cases and all 11 focused cases passed advisory R 4.5.3. Use the commands in
[conformance](conformance/README.md) with 4.6.1 before claiming target parity. The bundled manifest,
all four size checks and the audit of 44 JavaScript files passed. Worker gzip measured 751,589 of
751,616 bytes. The 27-byte margin is tight. In five alternating fresh Node runs per build, median
inline import and initialization took 1.97 s for 0.530 and 2.31 s for 0.529. Median retained JS heap
growth measured 12.03 and 12.01 MiB respectively. These runs overlapped other checks and exclude
Wasm memory. No browser performance claim follows from them.

The standard Playwright server hit loopback EPERM. Firefox 153 passed a routed offline check with
rewritten asset URLs in both execution modes, including local predicate lookup, condition calls, the
cubic gradient and reset. Repeat the standard suite on a host with loopback access.

The diagnostic discrepancy for `match.fun("x", FALSE)` recorded on this date was addressed in
profile 0.531.0. See the
[predicate selection contract](docs/compatibility-contract.md#predicate-selection-in-profile-05310).

## Pre-pilot verification on 13 December 2026

The tracker reported candidate `6d05a0ee3f1d4dbeb2b4ac5b157fcb2ca68e46b1c7409062bbf4978388310ea6` in
the source and rebuilt copies. The build used Node 24.14.0 and pnpm 11.17.0. See
[PROJECT_PLAN.md](PROJECT_PLAN.md) for the queue.

- Oracle discovery and native preflights use bounded asynchronous subprocess calls. Owned process
  fixtures and assisted-runner reports write directly to their output descriptors. The oracle
  discovery, package-evidence process, assisted-runner CLI and package-oracle unit tests passed
  their default cases. The nine-fixture owned assisted workflow also passed.
- In profile 0.527, a `NaN` override admitted a package with decoded resources. Profile 0.528
  rejects invalid byte limits with `NRS5015` before either execution mode starts. The new
  integration case, the existing resource budget case and the capability checks passed in a focused
  test run.
- The GNU R 4.5.3 advisory flat formatC and recursive nested-attribute tests passed, including the
  recursive promise and complex-number preflights. An advisory probe with two independently authored
  packages also confirmed the detach side effect of a rejected namespace unload. The release-gating
  comparison still requires GNU R 4.6.1.
- The rebuilt profile passed 2,239 checked-in cases, all four size limits and the browser bundle
  audit. Worker gzip measured 751,488 bytes against a 751,616-byte ceiling. Packed declarations, the
  consumer build and the package-tools CLI passed with cached dependencies and install scripts
  disabled. Playwright still received `EPERM` from its loopback connection.
- Vitest accounted for all 4,385 cases in six integration partitions and a separate run of the
  remaining files. Three startup timeouts passed on one-worker retries. The combined results were
  4,288 passes and 97 skips. `pnpm check` passed through grammar generation. Its duplicate serial
  unit run was stopped after the partitioned run finished. The build, manifest, ledger, bundle audit
  and size stages passed separately.

## Verification on 12 December 2026

Use [PROJECT_PLAN.md](PROJECT_PLAN.md) and the [tracking rules](docs/completion.md) for the current
queue. This snapshot has no Git metadata. The completion tracker reports candidate
`6564dc6a2c6834629c82beb8a19b60f6117a15c5da1c27b5bd9f74d231b9589e` before and after the build. The
tracker now hashes the root README and legal notices. It excludes the copies generated by
`pnpm build`. Changing the root README in an isolated copy changed the candidate digest.

- The pinned Node 24.14.0 and pnpm 11.17.0 build rebuilt the Tree-sitter grammar, packages and
  playground after a frozen install. The build reused digest-verified elementary Wasm. All four size
  limits and the audit of 44 JavaScript files passed.
- All 2,237 checked-in cases passed on the fresh 0.527.0 build. The S4 Math case previously failed
  in advisory GNU R because the flat observer evaluates each case in a fresh environment. The case
  now passes that environment to `setGeneric` explicitly. The focused checked-in and advisory GNU R
  4.5.3 comparisons passed. Advisory formatC, callable S3 Ops and `par` overlay comparisons also
  passed. The flat and recursive release gates rejected 4.5.3 and require 4.6.1.
- The Vitest suite accounted for 4,384 tests across six integration partitions and the remaining
  files. After single-worker retries for two test timeouts and two parse-suite setup timeouts, 4,285
  passed, 97 were skipped and two failed. The remaining package-oracle tests reproduced missing
  subprocess output on retry. A standalone Node child also exited successfully with empty captured
  streams after writing to both stdout and stderr.
- `pnpm check` passed formatting after the inventory guide was rewrapped. The first failure was
  `oracle:discovery:test`. Its CLI tests received `EPERM` from `spawnSync`. Separate
  package-evidence and assisted-runner CLI tests reported missing child output. The package-coverage
  suite, lint, dependency boundaries, both typechecks, capability manifest and ledger checks passed
  separately.
- The packed consumer declarations, Vite build and package-tools CLI passed with the cached pnpm
  store and dependency install scripts disabled. The standard run hit `EPERM` in esbuild's
  postinstall probe.
- Playwright hit `EPERM` connecting to loopback. Earlier runs of the matching runtime passed eight
  Chromium and Firefox tests. A serial WebKit retry passed three tests and reached the overall
  timeout at `required-072` in the long required-example test.
- All 24 non-holdout source archives matched the corpus SHA-256 pins. Package tiers still require
  fresh execution evidence. Formula remains sealed. Historical records show prior exposure of that
  version.

The remaining baseline gates are the standard CLI, package and browser checks on a host that
supports subprocess stream capture and loopback, followed by the pinned GNU R 4.6.1 comparison.

## Earlier Linux verification on 12 December 2026

The supplied /srv/storage/nativr snapshot has empty Git metadata. Both git status -sb and git log -1
failed, so HEAD and cleanliness are unknown. Profile 0.526.0 passed
`node scripts/compatibility-status.mjs --check` and
`node scripts/callable-domain-inventory.mjs --check`. Node 20.20.2 is available. pnpm is missing and
registry DNS failed. Restored ignored workspace links and the matching Linux Rolldown 1.1.5 binding
from a local installation. Keep Formula sealed.

1. Corrected four stale padded strings in the formatC integration test. The existing foundation
   fixture, contract and advisory Rscript 4.5.3 dput output agree. A fresh 4.6.1 comparison remains
   pending. The focused Vitest command below passed (1 pass, 570 filtered).
   `NATIVR_CONFORMANCE_FILTER=format-c-rounding node scripts/run-conformance.mjs` passed 1/1 after
   an isolated `node node_modules/typescript/bin/tsc -b --force` build. All five subsequent failures
   reproduced, starting with graphics-par-device-session-geometry-overlay-and-readonly.

2. Profile 0.527.0 passed all five focused cases after rebuilding with TypeScript in /tmp. Use
   `NATIVR_CONFORMANCE_FILTER` with each of graphics-par-device-session, graphics-par-png,
   direct-slot-replacement, s3-group-context and s4-vector-math in
   `node scripts/run-conformance.mjs`. The earlier incremental copy left a stale evaluator. For a
   fresh verification force the build. Regenerated the manifest, inventory and status. Both ledger
   checks above passed. R 4.5.3 corroborated overlay, Ops and Math output. Its methods namespace
   lacks the asS4 probe. The Windows PNG fixture remains the reference for the Windows dimensions.
   Next is Worker size.

3. `node scripts/run-conformance.mjs` on the isolated 0.527.0 TypeScript build passed 2,237/2,237
   including package-loader cases, up from 2,232/2,237 on the supplied build. This run preceded the
   Worker packaging changes. The first clustering split exceeded the budget and the asset copier
   rejected its import of the Worker entry. Verify the one-way preloaded modules next.

4. The preloaded clustering and ARIMA modules passed the asset copier and another 2,237/2,237 run.
   The Worker still exceeded the ceiling by 17 bytes. Moved differencing, parameter names and
   simulation into the same ARIMA module. The final source passed
   `node node_modules/vitest/vitest.mjs run packages/nativr/test/integration.test.ts -t 'clusters frequency|builds distance|keeps par device|formats numeric and character vectors|fits reusable seasonal ARIMA|simulates reusable univariate ARMA|Yule-Walker'`
   (7 passed, 564 filtered), both ledger checks and `node scripts/check-boundaries.mjs`. Recheck the
   final Worker gzip size and exercise the packaged modules.

5. `node scripts/check-bundle-size.mjs` passed all four budgets. Worker gzip measured 751,489 bytes,
   127 bytes under the 734 KiB limit. The library used Vite with existing parser and elementary Wasm
   assets. Only a Windows tree-sitter CLI was present. The playground built with CSS minification
   disabled locally because the Linux Lightning CSS binding is missing.
   `node scripts/audit-browser-bundle.mjs` passed on 44 JS files and
   `node scripts/capability-manifest.mjs --check` passed. ESLint passed on the edited TS. An offline
   npm pack of packages/nativr plus a temporary Node worker_threads adapter passed 13/13 foundation
   cases against the extracted Worker (formatC, graphics, S3/S4, kmeans and ARIMA). This is
   supplemental evidence only.

6. The full `node node_modules/vitest/vitest.mjs run --maxWorkers=4` started before the packaging
   edits. I stopped it after 20 minutes with only the startup banner and no totals. The seven
   focused integration tests above ran on the final source. The last full conformance pass preceded
   the final ARIMA extraction, which the packed Worker checks cover.

At this checkpoint the full verbose unit run, pinned oracle, browser and package smoke still needed
repeating. `pnpm check` and `pnpm test:e2e` could not start. The direct Playwright run failed to
start its server, loopback listen returned EPERM and Chromium startup failed. The recursive oracle
rejected R 4.5.3 and `node scripts/smoke-pack.mjs --skip-build` required pnpm.

## Earlier Windows reproduction notes

Checked 12 December 2026 on Windows at `f21bd60`. Open **C:\nativr** on this machine. Use the main
checkout. The detached scratch worktree listed by Git is archived outside the project. Its
experiments are separate from the baseline. Read [clean-room rules](docs/clean-room.md) before
running the oracle or package tools.

1. Run `git status -sb` and check the profile in `compatibility/status.json`. If HEAD has advanced,
   verify which results below still apply. The two generated ledger checks passed on December 12.
2. Check `node --version` and `pnpm --version`. This Windows shell defaulted to Node 20 and pnpm
   11.25. The following PowerShell commands select the installed project versions for this session
   and reproduce the first failure. For another machine use the setup at the end of this file.

```powershell
Set-Location C:\nativr
$env:Path = "$env:USERPROFILE\.cache\nativr-toolchains\emsdk\node\24.19.0_64bit;$env:Path"
$pnpmCli = "$env:LOCALAPPDATA\node\corepack\v1\pnpm\11.17.0\dist\pnpm.mjs"
node $pnpmCli --version
node node_modules/vitest/vitest.mjs run packages/nativr/test/integration.test.ts -t 'formats numeric and character vectors with formatC controls'
```

3. **Reproduced on December 12:** the assertion near line 37113 expects padded zero markers and
   padded values after trimming trailing zeros. The runtime returns unpadded strings. Compare the
   exact inputs with GNU R 4.6.1, preserving spaces. Review the foundation case
   `format-c-rounding-width-marks-zero-and-formals` alongside the unit test. Resolve the discrepancy
   using the observed strings and verify both tests.
4. Continue with the ordered backlog below. On this machine substitute `node $pnpmCli` for `pnpm`.
   Run builds and tests consuming generated files sequentially. The 24 local package archives are
   under `.tmp/handoff/pkgsrc`. Keep the Formula holdout sealed.
5. At each handoff record the date, tested revision, commands, passes, failures, skips and first
   unresolved case here. Run `node scripts/compatibility-status.mjs --check` and
   `node scripts/callable-domain-inventory.mjs --check`. Keep logs and scratch work outside the
   source tree. The counts below describe earlier runs unless explicitly dated.

## What works and where to look

| Area                   | Current evidence and limits                                                                                                                                                                                            |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser API and assets | Profile 0.533.0 passed all 15 browser cases on rerun. WebKit timing varies with host load. See the [public API](docs/public-api.md).                                                                                   |
| Language and runtime   | Profile 0.533.0 passed all 2,272 checked-in cases.                                                                                                                                                                     |
| Numerical behavior     | The runtime ships a correctly rounded elementary Wasm backend. Windows GNU R comparisons provide advisory evidence. The profile 0.533.0 comparison results above use GNU R 4.6.1 on Linux.                             |
| Packaging              | The packed runtime passed strict consumer type checking, a consumer build and project execution with the packed CLI and Worker.                                                                                        |
| Resources and security | The Linux Worker measured 733.9 KiB gzip against its 734 KiB limit. Browser host access is capability-gated. See the [security model](docs/security-model.md) and [platform adaptations](compatibility/profiles.json). |
| Local verification     | Use the dated Linux results above. Hosted workflows and dependency bots are disabled.                                                                                                                                  |

## Functionality by domain

All thirteen domains are partial. A binding can belong to several domains. The last column counts
bindings linked to recursive evidence. To inspect a particular function, look up its qualified name
in the [callable inventory](compatibility/callable-domain-inventory.json) for its runtime
classification, evidence and remaining gaps. The
[capability manifest](docs/compatibility-manifest.json) records the runtime surface. The
[compatibility contract](docs/compatibility-contract.md) describes the tested behavior.

| Domain             | Assigned bindings | With recursive evidence |
| ------------------ | ----------------: | ----------------------: |
| Language syntax    |                32 |                      13 |
| Value types        |               147 |                      19 |
| Calls and promises |               166 |                      57 |
| Environments       |               204 |                      20 |
| Vector semantics   |               423 |                      68 |
| Conditions         |                27 |                      17 |
| Object systems     |               425 |                      56 |
| Core namespaces    |               453 |                       3 |
| Numeric runtime    |               302 |                      12 |
| Data and time      |               314 |                      44 |
| I/O and platform   |               212 |                      10 |
| Package execution  |                68 |                       6 |
| Graphics           |               229 |                       0 |

## Support for pinned packages

Each row gives the highest recorded tier and the first blocker for promotion. P0 verifies archive
identity, P1 parsing, P2 loading, P3 attaching, P4 representative calls, P5 applicable examples, P6
applicable tests, and P7 applicable package-check behavior. Observations span profiles. The
[corpus](compatibility/package-corpus.json) records each pin, partition and supporting report.

| Package      | Tier | First recorded blocker                                    |
| ------------ | ---- | --------------------------------------------------------- |
| pkgconfig    | P5   | nested-tests-unverified                                   |
| generics     | P5   | test-execution-failed                                     |
| withr        | P4   | example-execution-failed                                  |
| R6           | P5   | test-execution-failed                                     |
| viridisLite  | P4   | example-execution-failed                                  |
| RColorBrewer | P4   | example-execution-failed                                  |
| labeling     | P5   | test-evidence-incomplete                                  |
| assertthat   | P4   | example-execution-failed                                  |
| crayon       | P4   | example-execution-failed                                  |
| praise       | P5   | test-execution-failed                                     |
| prettyunits  | P5   | test-execution-failed                                     |
| evaluate     | P4   | example-execution-failed                                  |
| numDeriv     | P6   | observation-mismatch                                      |
| abind        | P7   | Applicable checks passed for this pin                     |
| rprojroot    | P5   | test-execution-failed                                     |
| rstudioapi   | P5   | test-evidence-incomplete                                  |
| inline       | P4   | example-execution-failed                                  |
| rematch      | P5   | nested-tests-unverified                                   |
| whisker      | P4   | example-execution-failed                                  |
| zeallot      | P4   | example-execution-failed                                  |
| ini          | P5   | test-execution-failed                                     |
| cpp11        | P4   | example-execution-failed                                  |
| otel         | P4   | example-execution-failed                                  |
| BH           | P3   | representative-workload-unverified                        |
| Formula      | P0   | Sealed holdout. Evaluation awaits separate authorization. |

## Work in dependency order

1. **Establish a green baseline.** The focused formatC and S4 Math cases now pass against GNU R
   4.6.1. Repeat the checks above in a clean checkout with the pinned toolchain. Record fresh full
   unit, foundation, recursive oracle, browser and package smoke results together.
2. **Advance package support.** Reproduce first blockers on the pinned development and regression
   archives. Trace numDeriv output differences with deterministic inputs. Promote a package only
   when its applicable stages have complete inventories and passing evidence.
3. **Complete the language contract.** Classify the 1,303 pending bindings. For each domain cover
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
