# @nativr/runtime

## 0.1.0

### Minor Changes

- f21bd60: Add dynamic caller-stack `parent.frame()` lookup and column-major `t()` transposition
  with names, dimension names, factors, matrices, and atomic-column data frames.
- f21bd60: Add session-persistent GNU R-compatible `globalCallingHandlers()` registration, querying,
  replacement, stack ordering, clearing, suppression interaction, and top-level unhandled-error
  signaling.
- f21bd60: Add the usage-ranked `grDevices::colorRampPalette()` linear RGB and CIE Lab subset,
  including the measured `isoband` Viridis palette, bias, alpha interpolation, and a returned
  first-class palette function.
- f21bd60: Add GNU R-compatible beta density/probability/quantile and logistic/Weibull random
  contracts, preserve copy-on-modify while reusing exclusively owned local numeric storage, and add
  source-blind scoped-P7 evidence for unchanged DFBA 0.1.0.
- f21bd60: Add the GNU-shaped browser `stats::nlminb` subset, accept shared `optim` controls and
  non-finite intermediate line-search trials, and promote unchanged alabama 2025.1.0 through scoped
  P7 evidence.
- f21bd60: Add GNU-compatible `$` mutation for call objects, model-frame subset evaluation,
  top-level S4 generic promotion with ordinary-function fallback, `methods::extends` class-lineage
  queries, callable model-matrix contrast generators, single-/multiple-response `stats::lm.fit` QR
  results, nested list-to-data-frame expansion, model-frame row preservation, terms-driven
  intercepts, and S4-aware NA actions.

  Advance the unchanged modeltools 0.2-24 artifact through all installed examples, all 46 retained
  `regtest.R` expressions, all applicable package checks, and an independent package scenario. Its
  current corpus evidence therefore reaches the scoped P7 gate without package-specific rewriting.

  Add browser-native central `stats::qchisq()` and `stats::qf()` quantiles with vector recycling,
  stable tail/log-probability inversion, attributes, documented boundaries, and explicit non-central
  rejection. Use them to load unchanged ellipse 0.5.0 and record `stats::arima0` as its next shared
  installed-example blocker.

  Add GNU-compatible `utils::findMatches()` and `utils::rc.settings()` behavior plus private,
  hierarchy-aware Reference Class `callSuper()` routing. Use the shared contracts to advance
  unchanged GlobalOptions 0.1.4 through every applicable package check and an independent scenario
  to scoped P7.

- f21bd60: Add browser-native `grDevices::hcl()` conversion with vector recycling, alpha
  transparency, out-of-gamut fixup, missing values, exact formals, and pure-R package/Worker
  support.
- f21bd60: Add bounded browser-memory `save()`/`load()` workspaces and application-supplied pure-R
  package bundles with DESCRIPTION/NAMESPACE validation, dependency-ordered namespaces, imports,
  exports, S3 registration, lifecycle hooks, Worker transport, and `library()`/namespace APIs.
- f21bd60: Add a reusable `graphics::image()`/`image.default()` subset with S3 dispatch, regular
  raster grids, irregular polygon grids, colour intervals, missing transparency, and Worker graphics
  commands.
- f21bd60: Add GNU-compatible call and expression reflection, including language extraction,
  zero-argument control-flow entries, character-literal call-head canonicalization, missing-formal
  sentinels, first-class syntax bindings, `callCC()`, `bquote()` formals, and symbol output through
  `cat()`.
- f21bd60: Add deterministic installed-package `Built` metadata, GNU-shaped `sapply` matrix names,
  and the provenance-audited `datasets::Theoph` resource needed by unchanged pure-R package
  examples.
- f21bd60: Add first-class builtin attributes, a generic self-start model protocol, `stats::SSfol`,
  `stats::getInitial`, automatic `stats::nls` starting values, and value-only `predict.nls` support
  for reusable pure-R package compatibility.
- f21bd60: Add the usage-ranked browser raster graphics vertical slice required by measured
  systemfonts and httr examples, including owned page/window state, nativeRaster and RGB(A)
  conversion, device-independent Worker graphics events, output budgeting, public callbacks, and
  Playground Canvas rendering.
- f21bd60: Add deterministic build-time installation for pure-R source directories, tarballs, and
  CRAN-like repositories, with dependency locks, version checks, immutable resources, virtual
  `system.file()` paths, package identity lookup, Collate/platform/portable-encoding handling,
  repository digest verification, and an unchanged external package proof.
- f21bd60: Add usage-ranked `graphics::points()` support for zoo's documented S3 extension point and
  browser graphics, including vectorized plotting symbols and styles, coordinate-container inputs,
  missing point omission, Worker transport, Canvas rendering, and bounded display-list replay.
- f21bd60: Add reusable residual-row restoration, formal S4 slot-name reflection, correctly
  dispersed GLM covariance, and generic unavailable-Suggests diagnostics; advance the unchanged
  digest-pinned aod 1.3.3 package to scoped P7 and freeze trust 0.1-9 as the next source-blind
  holdout.
- f21bd60: Accept safe conditional NAMESPACE declarations and add reusable graphics, distribution,
  missing-data, control-record, and step-function contracts selected by the unchanged sfsmisc
  holdout. Add symbolic numeric matrices, formula dot substitution, and formula-as-language list
  structure plus browser-owned physical-record field counting while advancing the same artifact to
  its next shared import boundary. Expose the host-bound tools command-driver shape and advance the
  unchanged artifact through namespace, attachment, documentation, and representative execution to
  P4.
- f21bd60: Add GNU R-compatible arithmetic attribute propagation and standalone linear/spline
  `colorRamp`, enabling unchanged viridisLite 0.4.3 installation and palette execution.
- f21bd60: Add usage-ranked `as.roman()` and the measured pillar `utils::` row-identifier path with
  integer-backed Roman values, canonical formatting, documented historical parsing, and matrix shape
  retention.
- f21bd60: Add reusable `grDevices::as.graphicsAnnot` coercion, `stats::hatvalues` S3/lm
  diagnostics, and `stats::qqline` and `stats::plot.stepfun` geometry, language-tail pairlist
  semantics, and preserved promise provenance for forwarded captured dots. Advance the unchanged
  `plotmo` source-blind package through its complete generic package-check plan while retaining its
  independently authored P7 multi-predictor blocker explicitly.
- f21bd60: Add usage-ranked `base::aperm()` and `aperm.default()` array-axis permutation with named
  dimensions, resize behavior, lazy S3 dispatch, `NextMethod`, and bounded column-major storage
  reordering.
- f21bd60: Add browser-native `graphics::axis()` drawing with linear default and explicit ticks,
  character or numeric labels, usage-ranked graphical controls, exact formals, and pure-R
  package/Worker support.
- f21bd60: Add usage-ranked, session-local locale inspection and mutation with `.LC.categories`,
  `Sys.getlocale()`, `Sys.setlocale()`, and deterministic C, Italian, and US `Sys.localeconv()`
  monetary profiles.
- f21bd60: Add usage-ranked `graphics::text()` support for zoo's rotated plot labels, including S3
  dispatch, coordinate and style recycling, Worker transport, Canvas rendering, and bounded
  display-list replay.
- f21bd60: Add generic documented LazyData name mapping, GNU-shaped `format.pval()`, line-end
  semantics and device rendering, recursive plotmath labels, plot title controls, zero-row
  data-frame behavior, and unchanged `diagram` package evidence.
- f21bd60: Add frequency-prioritized `with()` data masks and `local()` environments while preserving
  dynamic evaluation visibility.
- f21bd60: Add browser-native `graphics::filled.contour()` with generic scalar-band geometry, Worker
  viewport transport, compound-ring Canvas/raster/vector rendering, and unchanged `shape` package
  evidence.
- f21bd60: Add usage-ranked `debug()`, `undebug()`, `debugonce()`, and `isdebugged()` with
  evaluator-local function-object state, GNU R-shaped persistent and one-shot marks, and bounded
  closure stepping over the existing inline/Worker readline host bridge.
- f21bd60: Add a browser-owned graphics-device lifecycle with `dev.cur`, `dev.list`, `dev.off`, and
  `graphics.off`, including held-command flushing, graphical-parameter reset, and reopen behavior.
- f21bd60: Add isolated, configurable session environment variables with GNU R-compatible
  `Sys.getenv()`, `Sys.setenv()`, and `Sys.unsetenv()` behavior, including Worker transport, reset
  restoration, and unchanged `withr::with_envvar()` execution.
- f21bd60: Add usage-ranked `base::gzcon()` with bounded browser-native gzip reads and close-time
  writes over session files and immutable pure-R package resources.
- f21bd60: Add reusable `stats::interaction.plot` grouping, callback, rendering, axes, annotations,
  and legend behavior over the browser graphics command stream.
- f21bd60: Add usage-ranked `graphics::lines()` and exported `lines.default()` with package-owned S3
  dispatch, shared coordinate normalization, all documented plot types, missing-value path breaks,
  GNU R-shaped visibility and style rules, and bounded Worker, Canvas, PNG, and display-list output
  through the existing segment and point graphics journal.
- f21bd60: Add GNU-shaped `methods::functionBody` reflection, preload split graphics encoders before
  runtime readiness to preserve offline evaluation, and promote unchanged logging 0.10-111 to scoped
  P7.
- f21bd60: Add GNU R-compatible NULL extraction, index forcing, and replacement promotion, enabling
  unchanged R6 2.6.1 multi-level inheritance and `super` method paths.
- f21bd60: Add usage-ranked `utils::browseURL()` with R-function dispatch, suppression, bounded
  virtual-file snapshots, and an inert Worker-safe host navigation-request API.
- f21bd60: Add bounded GNU R XDR v2/v3 and gzip serialization for `serialize()`/`unserialize()`,
  `saveRDS()`/`readRDS()`/`infoRDS()`, and `save()`/`load()`. Load packaged `data/*.rda` and
  `R/sysdata.rda` resources into pure-R package environments without translating package code.
- f21bd60: Add bounded `readLines()` and `writeLines()` support for session text and immutable
  package files, retain package metadata and R source for virtual lookup, and provide interruptible
  Worker-safe `Sys.sleep()` semantics.
- f21bd60: Add usage-ranked `grDevices::pdf()` with recording-only `pdf(NULL)`, browser-native
  bounded PDF serialization, multi-page and numbered-page output, base-14 fonts, metadata, Flate
  compression, virtual-file lifecycle, GNU R differential evidence, and default Worker coverage.
- f21bd60: Add usage-ranked `base::pipe()` as a lazy, bounded connection over the explicit
  `systemCommand` host capability, including read/write status semantics, pure-R package use, and
  Worker execution.
- f21bd60: Add GNU R-compatible `readline()` with non-interactive defaults and an explicit
  asynchronous inline/Worker host adapter for pure-R package and browser input flows.
- f21bd60: Add first-class GNU R-shaped `[[<-` callable replacement with trailing positional `value`
  matching, recursive list paths, dimensional replacement, deletion and extension, and ordinary
  S3/S4 dispatch.

  Discover, catalog, decode, attach, and execute browser-owned installed package demo scripts
  through `utils::demo()` without ambient filesystem or network access. Use these shared contracts
  to advance the unchanged registry 0.5-1 source-blind artifact through every applicable package
  check to scoped P7 without package-specific rewriting.

- f21bd60: Add usage-ranked `utils::available.packages()` and `contrib.url()` with GNU R-shaped
  repository matrices, source-index DCF parsing, built-in and package-defined filters, session
  caching, explicit URL-host transport, resource bounds, and unchanged pure-R package/Worker
  evidence.
- f21bd60: Add usage-ranked `base::socketConnection()` through an explicit bounded duplex
  inline/Worker host adapter, including timeout, lifecycle, pure-R package, Playground, and GNU R
  compatibility evidence.
- f21bd60: Add usage-ranked `base::system()` through a fail-closed, explicitly configured host
  command handler, including GNU R 4.6 formals and validation, captured output and status behavior,
  bounded inline and Worker request/result transport, pure-R package invocation, and a virtual
  allow-listed Playground example without implicit shell or process access.
- f21bd60: Preserve character, logical, integer, double, complex, and raw storage with missing
  values when flattening existing arrays, and expose `ftable` from its GNU-compatible stats
  namespace.
- f21bd60: Add usage-ranked `graphics::title()` annotations with session graphics parameters, Worker
  events, device rendering, and source-only package coverage.
- f21bd60: Add frequency-prioritized lazy `subset()` selection for vectors, lists, matrices, and
  data frames, plus GNU R-compatible function-position lookup past non-callable bindings.
- f21bd60: Add usage-ranked `base::unz()` with bounded browser-native stored and DEFLATE ZIP-member
  reads over session files and immutable pure-R package resources, including Worker and
  package-loading evidence.
- f21bd60: Add GNU-compatible `graphics::plot.function` dispatch through the shared curve and
  graphics path, including callable evaluation, endpoint precedence, invisible coordinate results,
  graphical-control forwarding, and integer-valued `seq.int` coordinate storage.
- f21bd60: Add the GNU R-shaped Cauchy distribution family, including vectorized density,
  probability, quantile, and random generation over the evaluator-owned seeded random stream.
- f21bd60: Preserve exact per-string bytes and R encoding marks across character operations,
  replacement, subsetting, and XDR serialization, and add `Encoding`, `Encoding<-`, `enc2native`,
  and `enc2utf8`.
- f21bd60: Add reusable `grDevices::colorConverter`, `colorspaces`, and `rgb2hsv` behavior, custom
  converter routing, GNU-compatible structural attribute updates, explicit non-callable capability
  bindings, and shared static geometry and serialization utilities for browser graphics devices.
- f21bd60: Add GNU R-shaped `stats::filter()` convolution and recursive time-series filtering,
  including matrix series, circular boundaries, missing-value propagation, initial recursive state,
  and pure-R package loading evidence.
- f21bd60: Add a session-local `methods::setAs` coercion registry and `methods::as` dispatch,
  including inherited source classes, core constructor fallback, identity coercions, namespace
  access, and the package-defined IDate/ITime conversion shapes measured in data.table.
- f21bd60: Expand `cbind.data.frame` over atomic and list matrices, preserve GNU-compatible row/name
  and list-column structure, admit expression/language/symbol grid text annotations, and raise the
  shared finite package-test cumulative allocation profile for high-resolution package examples.
- f21bd60: Add usage-ranked `graphics::matplot()` matrix-series drawing for bit64's measured browser
  plots, including column/style cycling, log coordinates, Worker rendering, and bounded display-list
  replay.
- f21bd60: Add the usage-ranked `stats::update()` S3 extension seam for zoo's documented lattice
  call, including lazy dots, inherited dispatch, `NextMethod`, and explicit built-in default
  boundaries.
- f21bd60: Add deterministic, resettable GNU R-compatible `search()` inspection of the standard
  session startup path.
- f21bd60: Add usage-ranked `stats::ts.plot()` with equal-frequency time-grid alignment, gap-aware
  browser graphics, recycled `gpars` styles, dynamic `par("usr")`, pure-R package execution, and
  default Worker/Canvas coverage.
- f21bd60: Add GNU R-compatible `lag()` time-coordinate shifting for owned vectors, lists, matrices,
  arrays, and existing time series, including offset rounding warnings, attribute preservation, and
  lazy custom S3 method dispatch.
- f21bd60: Add usage-ranked `sample.int()` with exact fixed-seed integer sampling, replacement,
  no-replacement, hash, weighted, and large-population paths, plus the `.Machine` constants required
  by observed package code.
- f21bd60: Add GNU R-shaped `utils::packageDescription()` access to validated source-package
  DESCRIPTION metadata and bounded core-package fields without loading package namespaces.
- f21bd60: Close the unchanged `operator.tools` 1.6.3.1 pure-R package at P7 with a locked,
  resettable Base R `.Options` pairlist synchronized across the base environment and namespace, plus
  flat and recursive GNU R oracle evidence.
- f21bd60: Add package-neutral S4 parent-object initialization, target-aware `setAs()` coercions,
  `slot()` and `slot<-` accessors, and `image.default(asp=)` window handling.

  Classify GNU R version/platform-bound `.Rout.save` transcripts as explicitly not applicable while
  still executing their retained package tests. Use the reusable semantics and package-check policy
  to advance the unchanged, digest-pinned pixmap 0.4-14 source package through its applicable checks
  and an independently authored GNU R-matched constructor/coercion/channel/subsetting scenario.

- f21bd60: Add the frequency-prioritized initial condition-system slice with errors, warnings,
  messages, handlers, suppression, visibility, and uncatchable resource limits.
- f21bd60: Add usage-ranked `base::tapply()` ragged-array grouping with factor-level dimensions,
  scalar simplification, list-array results, forwarded arguments, `FUN = NULL` group codes, and
  bounded allocation. Repair dimensional extraction from list arrays so `[[` callbacks can consume
  those results.
- f21bd60: Index installed source-package vignettes at build time and expose GNU R-shaped
  `utils::vignette()` catalog and topic lookup through browser-owned package resources in inline and
  Worker sessions. Raise the enforced Worker gzip budget by 1 KiB to retain validation and GNU R
  edge behavior.
- f21bd60: Add a deterministic browser-native `utils::sessionInfo()` shape for package code that
  inspects the runtime platform, locale, random-number kinds, attached core packages, and target R
  version.
- f21bd60: Add usage-ranked `match.arg()` choice normalization with exact and partial matching,
  several-choice selection, original choice types/names, NULL behavior, and owned caller-formal
  default inference.
- f21bd60: Add usage-ranked `gc()` and adjacent `gcinfo()` over a deterministic census of the
  reachable NativR R-value graph, including GNU R-shaped reports, resettable maxima, verbose output,
  and shared `system.time(gcFirst)` collection accounting without claiming access to the host
  JavaScript heap.
- f21bd60: Add browser-owned `file.info()`, `file.mode()`, `file.mtime()`, and `file.size()`
  metadata for session files, directories, and immutable package resources, with GNU R-shaped
  classes and missing rows.
- f21bd60: Add delayed function-exit handlers with GNU R 4.6 ordering, replacement, clearing,
  error-path, and visibility behavior, plus attribute-preserving `I()` class marking.
- f21bd60: Add GNU R-shaped lazy `url()` connections through an explicit bounded inline/Worker byte
  adapter, including pure-R package, gzip, Playground, and differential compatibility evidence.
- f21bd60: Close reusable GNU-compatible `rep()` dispatch, simulated-annealing, `noquote()`,
  array-subscript, empty-replacement, and chained-replacement semantics exposed by unchanged magic
  1.6-1.

  Advance the pinned magic artifact through every applicable generic package check and an
  independent GNU-matched multidimensional scenario to scoped P7 without package-specific rewriting.

- f21bd60: Add the usage-ranked linear-model vertical slice: formula/data model frames,
  browser-native least squares, factors and treatment contrasts, missing/weighted/offset fits,
  `lm()`/`aov()` objects, model accessors, design matrices, and prediction with differential GNU R
  evidence.
- f21bd60: Add usage-ranked `sink()` and `sink.number()` with persistent output/message diversion,
  shared `capture.output()` ordering, bounded browser-memory connections, and pure-R Worker
  coverage.
- f21bd60: Add usage-ranked `graphics::polygon()` area fills with recycled fill and border styles,
  missing-value polygon splitting, matrix/list coordinates, Canvas rendering, and bounded
  display-list record/replay.
- f21bd60: Add generic `split<-` replacement with S3 dispatch across browser-owned vector, matrix,
  list, and data-frame values; admit and validate `plot.default(las=)`; expose `stats::ave` from its
  GNU R namespace; and decode standard ASCII aliases in bounded version-3 serialized package data.

  Use those reusable foundations to advance unchanged vipor 0.4.7 through all applicable package
  checks and an independent GNU R-matched scenario spanning all 13 exports to scoped P7, without
  package-specific rewriting or relaxed resource limits.

- f21bd60: Close reusable model-frame, QR transformation, triangular solve, generic
  terms/model-matrix, and lazy `matplot` panel lifecycle contracts exposed by the unchanged `pls`
  pure-R package holdout.
- f21bd60: Add GNU R-compatible `sys.call()` inspection for current, absolute, and relative R-syntax
  closure frames with owned language values, bounded frame-index coercion, and coercion warnings.
- f21bd60: Run unchanged, digest-pinned `generics 0.1.4` and `withr 3.0.3` source packages as
  external compatibility proofs. Add call-rooted replacement, closure formal and environment
  replacement, `bquote()` substitution, mixed language/list combination, list-backed environments,
  dynamic caller frames, hook registration, closure-like builtin formals, and a session-scoped
  `graphics::par()` subset used by generated pure-R state wrappers.
- f21bd60: Add usage-ranked environment-to-list conversion with S3 dispatch, local binding
  enumeration, hidden-name and ordering controls, hash-aware unsorted order, and lazy-promise
  forcing.
- f21bd60: Add usage-ranked `utils::object.size()` with deterministic GNU R 4.6-shaped 64-bit object
  accounting, character sharing, recursive values, attributes, language objects, closures,
  environment boundaries, and `object_size` formatting and printing across legacy, IEC, and SI
  units.
- f21bd60: Preserve GNU-compatible one-dimensional array and table metadata through sorting and
  scalar or empty subsetting, and add generic `charmatch()` exact, ambiguous-partial, coercion,
  `nomatch`, warning, and formal-argument behavior.

  Use those reusable Base semantics to advance unchanged dynamicTreeCut 1.63-1 through every
  applicable package check and an independent GNU R-matched scenario spanning all six exports to
  scoped P7, without package-specific rewriting or relaxed resource limits.

- f21bd60: Add usage-ranked `base::.Call()` through an explicit typed native/Wasm adapter.
  Applications register cloneable module/routine metadata, receive data-only R snapshots through
  inline or Worker execution, and return a validated bounded snapshot. The default remains
  capability-free, while `getLoadedDLLs()` now reports only explicitly registered modules.
- f21bd60: Add usage-ranked `stats::rlnorm()` with historical Inversion-RNG sequence compatibility,
  vectorized log-scale parameters, zero-deviation point masses, missing/domain warnings, namespace
  access, and bounded output.
- f21bd60: Add environment-scoped dynamic `registerS3method()` registration, replacement,
  package-load rollback, and inline/default-Worker source-package evidence.
- f21bd60: Add the base `pi` binding and usage-ranked `tan()` with measured `testthat` and
  `data.table` expressions, real and complex vectorization, metadata and missingness preservation,
  non-finite limits, and differential warning evidence.
- f21bd60: Match GNU `as.name` and `as.symbol` identity and atomic first-element coercion, preserve
  compact arithmetic-operator spacing in deparsed language, and advance unchanged formula.tools
  1.7.1 to source-blind P7. Make the packaged CLI consume the CommonJS XZ decoder through its
  portable default interop surface. Advance the unchanged gridBase 0.4-7 holdout to source-blind P7
  through reusable grid viewport transforms, inherited graphical parameters, rectangle grobs, and
  GNU-compatible `par(mfrow=)`/`par(mfg=)` layout state. Classify standard package lifecycle hooks
  outside ordinary export-documentation coverage, and advance the unchanged `gsubfn` 0.7
  source-blind artifact at P4 through browser-owned `BOD` and `CO2`, generic data-frame aggregation,
  compound formula language, all standard `matplot` types, conjugate-gradient `optim`, and atomic
  `rep()` count coercion. Its ordered first blocker is now the unresolved `chron` Suggests
  dependency used by `example:list`.
- f21bd60: Add the usage-ranked `utils::View()` browser vertical slice measured in rstudioapi,
  including owned data-frame coercion, character-formatted tabular events, inline and Worker
  callbacks, output budgeting, custom `as.data.frame` dispatch, and Playground table rendering.
- f21bd60: Add usage-ranked `graphics::segments()` with posterior's measured vertical-interval
  example, vectorized coordinate and style recycling, missing and non-finite omission, Worker-safe
  graphics events, Canvas rendering, and owned display-list record/replay support.
- f21bd60: Add usage-ranked `stats::pnorm()` with posterior's measured vectorized-mean example,
  recycled real arguments, lower and upper ordinary/log tails, longest-input attributes, point-mass
  and missing/domain behavior, and independently implemented far-log-tail evaluation.
- f21bd60: Add a browser-native `graphics::legend()` slice for the measured zoo call shapes,
  including device-independent Worker events, Canvas rendering, bounded display-list record/replay,
  and an invisible GNU R-shaped geometry result.
- f21bd60: Add usage-ranked `stats::rgamma()` with posterior's measured scalar shape/rate examples,
  vectorized parameters, rate/scale validation, deterministic session reseeding, distribution
  moments, degenerate limits, and missing/domain behavior.

### Patch Changes

- f21bd60: Add reusable `stats::ksmooth` box and normal kernel regression with sorted explicit
  points and generated evaluation grids.
- f21bd60: Recover explicit semicolon terminals in normalized parse data, render custom infix block
  operands with GNU-shaped deparse lines, and preserve the original argument position when `rbind()`
  or `cbind()` dispatches past leading `NULL` values.

  Use the shared contracts to keep unchanged lambda.r, futile.logger, and VennDiagram package checks
  passing without package-specific runtime behavior.

  Make S4 generic dispatch force only declared signature arguments while preserving missing and lazy
  non-signature promises, forward literal ellipsis promises through special `rep()`, and implement
  the GNU-shaped `c.POSIXct` class, name, and compatible-time-zone contract. The generic package
  checker now keeps its repository index cache and reports the exact failed plan when unchanged
  timeDate regresses; flat and exact recursive GNU observations cover the semantics, and timeDate
  4052.112 passes the complete current P7 plan through the shared paths.

- f21bd60: Add the generic exported `tools::assertError` contract with lazy error capture, class
  filtering, invisible condition-list results, diagnostics, and optional message output.
- f21bd60: Add usage-ranked `withVisible` with single-evaluation visibility capture for assignments,
  invisible calls, dynamic evaluation, nested results, lazy forwarded promises, and already-forced
  promises.
- f21bd60: Add usage-ranked `as.raster` and `is.raster` support for ragg capture matrices, grayscale
  vectors, RGB(A) arrays, raster identity, custom S3 methods, and the existing browser RGBA command
  path.
- f21bd60: Add usage-ranked `utils::type.convert` with the measured data.table split-column path, S3
  default, list, and data-frame methods, logical/integer/double/complex inference, factor/character
  fallback, decimal and missing-string controls, matrix shape retention, and bounded validation.
- f21bd60: Add usage-ranked `grDevices::dev.hold()` and `dev.flush()` with nested browser-device
  hold levels, cross-evaluation graphics buffering, bounded pending raster memory, and ordered
  release when the hold level returns to zero.
- f21bd60: Add usage-ranked `grDevices::recordPlot()` and `replayPlot()` with a bounded,
  independently owned browser display list, same-session page/window/raster replay, hold/flush
  integration, and explicit boundaries for external recorded-plot formats and package reloading.
- f21bd60: Add usage-ranked `stats::ppoints()` with posterior's measured quantile-grid call shape,
  documented default offsets, observation-vector lengths, numeric and complex offsets, recycling and
  attributes, lazy nonpositive results, and browser allocation guards.
