# @nativr/base

## 0.1.0

### Minor Changes

- f21bd60: Add dynamic caller-stack `parent.frame()` lookup and column-major `t()` transposition
  with names, dimension names, factors, matrices, and atomic-column data frames.
- f21bd60: Add frequency-prioritized real and complex logarithm/exponential functions with recycled
  bases, stable near-zero paths, domain warnings, missingness, and attribute preservation.
- f21bd60: Add the frequency-ranked `stats::optim` BFGS callback path with explicit or numerical
  gradients, lazy forwarded arguments, named parameters, scaling controls, optional Hessians, and
  GNU R-shaped results.
- f21bd60: Add session-persistent GNU R-compatible `globalCallingHandlers()` registration, querying,
  replacement, stack ordering, clearing, suppression interaction, and top-level unhandled-error
  signaling.
- f21bd60: Add bounded GNU R-compatible `diff()` behavior for numeric and complex vectors, row-wise
  matrices, Date/POSIX intervals, regular time series, missing values, integer overflow, and
  retained result metadata.
- f21bd60: Add the usage-ranked `grDevices::colorRampPalette()` linear RGB and CIE Lab subset,
  including the measured `isoband` Viridis palette, bias, alpha interpolation, and a returned
  first-class palette function.
- f21bd60: Add frequency-prioritized lazy vectorized `ifelse()` selection with positional recycling,
  atomic/list promotion, missing-test propagation, and test-attribute retention.
- f21bd60: Add usage-ranked `base::shQuote()` with browser-default Unix `sh`, explicit `csh`, `cmd`,
  and `cmd2` quoting, partial type matching, character coercion and S3 dispatch, pure-R package and
  Worker coverage, and GNU R-compatible closure type reporting for R-level builtin wrappers.
- f21bd60: Add GNU R-shaped `base::args()` callable signature reconstruction for closures,
  registered builtins, operators, and character function names, with inline and Worker
  source-package evidence.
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

- f21bd60: Execute standard numeric-response custom GLM-family callbacks through fitting, residuals,
  summaries, and response prediction; match `vcov.lm()` method arguments while preserving lazy extra
  dots; and advance the unchanged, digest-pinned qvcalc 1.0.4 package to scoped P7 without
  package-specific runtime logic.
- f21bd60: Add GNU-shaped direct `stats::glm.fit` behavior and recursively differentiable
  normalized-language `stats::D` arithmetic, and advance the unchanged digest-pinned trust 0.1-9
  package through the complete applicable generic package-check plan without package-specific
  runtime logic.
- f21bd60: Add usage-ranked `base::dget()`, `dput()`, `tempfile()`, and `unlink()` over bounded
  session-local browser-memory text paths, including bit64's measured classed-data-frame
  serialization roundtrip.
- f21bd60: Reflect omitted `formals()` calls against the active caller and support GNU-shaped
  character/envir function lookup defaults.
- f21bd60: Add GNU R-compatible atomic `rle()` encoding with typed values, classed length/value
  results, missing-value run boundaries, empty inputs, and input-attribute validation.
- f21bd60: Add bounded GNU R-compatible `as.formula()` coercion from character and owned language
  values, including caller or explicit environments, existing-formula identity, and deprecated
  vector-input warnings.
- f21bd60: Add browser-native `grDevices::hcl()` conversion with vector recycling, alpha
  transparency, out-of-gamut fixup, missing values, exact formals, and pure-R package/Worker
  support.
- f21bd60: Add GNU R-compatible lazy `evalq()` capture with caller, explicit, NULL, list, pairlist,
  and data-frame evaluation environments, optional enclosures, mutation, and visibility propagation.
  Extend `eval()` to share the same bounded mask and enclosure behavior.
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
- f21bd60: Give list-backed lookup environments an empty parent and carry unchanged lm.beta 1.7-3
  through the generic package-check and independent GNU R evidence path.
- f21bd60: Add deterministic installed-package `Built` metadata, GNU-shaped `sapply` matrix names,
  and the provenance-audited `datasets::Theoph` resource needed by unchanged pure-R package
  examples.
- f21bd60: Add frequency-prioritized `head()` selection and bounded `str()` structural output with
  GNU R black-box conformance coverage.
- f21bd60: Add first-class builtin attributes, a generic self-start model protocol, `stats::SSfol`,
  `stats::getInitial`, automatic `stats::nls` starting values, and value-only `predict.nls` support
  for reusable pure-R package compatibility.
- f21bd60: Add the usage-ranked browser raster graphics vertical slice required by measured
  systemfonts and httr examples, including owned page/window state, nativeRaster and RGB(A)
  conversion, device-independent Worker graphics events, output budgeting, public callbacks, and
  Playground Canvas rendering.
- f21bd60: Add browser-safe `system.time` and `proc.time` with lazy expression timing, GNU R-shaped
  `proc_time` values, monotonic elapsed time, and timed-error output.
- f21bd60: Add deterministic build-time installation for pure-R source directories, tarballs, and
  CRAN-like repositories, with dependency locks, version checks, immutable resources, virtual
  `system.file()` paths, package identity lookup, Collate/platform/portable-encoding handling,
  repository digest verification, and an unchanged external package proof.
- f21bd60: Add persistent browser-admissible core parallel cluster environments and route bounded
  `stats::optim(method = "L-BFGS-B")` calls through the audited Wasm backend, carrying the unchanged
  digest-pinned optimParallel 1.0-3 package through the complete applicable generic P7 plan.
- f21bd60: Add the frequency-ranked `grDevices::rainbow` palette and the adjacent `terrain.colors`,
  `topo.colors`, and `cm.colors` family through a shared browser-native HSV conversion path,
  including recycling, alpha, reversal, namespace/package access, and GNU R differential cases.
- f21bd60: Render explicit `persp(col=)` surface facets as depth-ordered browser polygons with
  reusable border, missing-cell, Worker, device, and display-list behavior.
- f21bd60: Add usage-ranked `graphics::points()` support for zoo's documented S3 extension point and
  browser graphics, including vectorized plotting symbols and styles, coordinate-container inputs,
  missing point omission, Worker transport, Canvas rendering, and bounded display-list replay.
- f21bd60: Add frequency-prioritized `any()` and `all()` logical summaries with empty identities,
  three-valued missingness, exact `na.rm` handling, eager argument evaluation, and coercion
  warnings.
- f21bd60: Add reusable residual-row restoration, formal S4 slot-name reflection, correctly
  dispersed GLM covariance, and generic unavailable-Suggests diagnostics; advance the unchanged
  digest-pinned aod 1.3.3 package to scoped P7 and freeze trust 0.1-9 as the next source-blind
  holdout.
- f21bd60: Match GNU-observed Brent root-finding step safeguards, final-bracket precision, and the
  observable final callback evaluation returned through `stats::uniroot()`.

  Advance the unchanged source-blind implied 0.5 artifact through every applicable package check and
  an independently authored all-method numeric scenario to scoped P7.

- f21bd60: Match GNU R's observable RNG-state advancement for terminal singleton draws in default
  Rejection sampling, and add source-blind scoped-P7 evidence for unchanged dfoptim 2023.1.0.
- f21bd60: Add browser-owned input text connections and GNU R-shaped `source()` evaluation across
  virtual files, package resources, explicit environments, pure-R package namespaces, and the
  default Worker.
- f21bd60: Add browser-native L'Ecuyer-CMRG generation and exact parallel stream/substream jumps,
  and advance the unchanged digest-pinned itertools 0.1-3 package through the complete applicable
  generic package-check plan without package-specific runtime logic.
- f21bd60: Accept safe conditional NAMESPACE declarations and add reusable graphics, distribution,
  missing-data, control-record, and step-function contracts selected by the unchanged sfsmisc
  holdout. Add symbolic numeric matrices, formula dot substitution, and formula-as-language list
  structure plus browser-owned physical-record field counting while advancing the same artifact to
  its next shared import boundary. Expose the host-bound tools command-driver shape and advance the
  unchanged artifact through namespace, attachment, documentation, and representative execution to
  P4.
- f21bd60: Add GNU R-shaped standard terminal connections, connection introspection and lifecycle
  helpers, and bounded stdout/stderr routing for direct, pure-R package, and Worker execution.
- f21bd60: Dispatch `as.vector` through package-defined S3 methods with GNU-compatible default-mode
  and base factor/data-frame precedence, and add unchanged tictoc P7 package evidence.
- f21bd60: Add GNU R-compatible arithmetic attribute propagation and standalone linear/spline
  `colorRamp`, enabling unchanged viridisLite 0.4.3 installation and palette execution.
- f21bd60: Add the provenance-audited `datasets::volcano` matrix and browser perspective main-title
  rendering.
- f21bd60: Add usage-ranked `base::readChar()` over raw vectors, immutable package resources,
  mutable session files, and evaluator-owned file, URL, and gzip connections with UTF-8/byte
  counting, cursor, EOF, warning, invalid-input, and resource-limit behavior.
- f21bd60: Add bounded GNU R-compatible `diag()` construction and extraction across scalar
  dimensions, rectangular matrices, atomic types, factor/list coercion, missing values, and matching
  dimension names.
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
- f21bd60: Generalize `apply()` to N-dimensional arrays and multi-axis margins while preserving
  slice and result dimensions and dimnames. Advance the compatibility profile with source-blind P7
  evidence for the unchanged RSpincalc 1.0.2 package and freeze dichromat 2.0-1 as the next unopened
  holdout.
- f21bd60: Add browser-native `graphics::axis()` drawing with linear default and explicit ticks,
  character or numeric labels, usage-ranked graphical controls, exact formals, and pure-R
  package/Worker support.
- f21bd60: Add usage-ranked, session-local locale inspection and mutation with `.LC.categories`,
  `Sys.getlocale()`, `Sys.setlocale()`, and deterministic C, Italian, and US `Sys.localeconv()`
  monetary profiles.
- f21bd60: Add usage-ranked `graphics::text()` support for zoo's rotated plot labels, including S3
  dispatch, coordinate and style recycling, Worker transport, Canvas rendering, and bounded
  display-list replay.
- f21bd60: Add bounded session-owned `file()` connections with GNU R-style open, close, access,
  cursor, seek, summary, and file-existence behavior, and route text I/O, `cat()`, and
  `capture.output()` through those connections without exposing the host filesystem.
- f21bd60: Add reusable call-valued symbolic differentiation, warning-condition assertion and
  deprecation contracts, plus BFGS trace controls, advancing the unchanged nor1mix package to its
  next generic bandwidth-selection blocker.
- f21bd60: Add generic documented LazyData name mapping, GNU-shaped `format.pval()`, line-end
  semantics and device rendering, recursive plotmath labels, plot title controls, zero-row
  data-frame behavior, and unchanged `diagram` package evidence.
- f21bd60: Add frequency-prioritized `with()` data masks and `local()` environments while preserving
  dynamic evaluation visibility.
- f21bd60: Add the usage-ranked `as.POSIXlt()` slice required by measured testthat and zoo examples,
  including an owned UTC/GMT 11-component representation, fractional and missing seconds,
  POSIXlt-specific length/name behavior, documented attributes, and S3 dispatch.
- f21bd60: Add the complete browser-owned `datasets::esoph` resource and preserve structured
  missing-package evidence when `system.file(..., mustWork = TRUE)` targets an unavailable optional
  dependency, so generic package checks can distinguish unavailable Suggested packages from genuine
  missing files.
- f21bd60: Accept R expression vectors as generic graphics legend labels, including the
  `c(quote(...))` form used by unchanged pure-R package examples.
- f21bd60: Preserve recursive runtime values inside constructed R calls, implement the complete
  standard `stats::make.link` contract, and advance unchanged `enrichwith` evidence through scoped
  P7.
- f21bd60: Add GNU R-shaped `file.copy()` over browser-owned session files, directories, and
  immutable pure-R package resources, including vectorization, overwrite and recursive modes, binary
  preservation, bounded storage, and Worker-tested package execution.
- f21bd60: Add usage-ranked `base::file.create()` with GNU R-shaped dots and `showWarnings`
  matching, vectorized zero-byte creation and truncation, preflight validation, per-path warnings,
  pure-R package execution, virtual-filesystem resource limits, and default Worker coverage.
- f21bd60: Add usage-ranked `base::file.remove()` with GNU R-shaped per-path logical results and
  warnings over mutable session files, while preserving open connections, directories, immutable
  package resources, and host paths.
- f21bd60: Add browser-native `graphics::filled.contour()` with generic scalar-band geometry, Worker
  viewport transport, compound-ring Canvas/raster/vector rendering, and unchanged `shape` package
  evidence.
- f21bd60: Preserve GNU-compatible dimensions and dimension names when formatting atomic matrices
  and arrays.
- f21bd60: Add the usage-ranked browser-native `factorial()` numeric vector surface.
- f21bd60: Add the usage-ranked `weekdays` S3 generic plus Date and POSIXt methods with
  deterministic C-locale names, recycled abbreviation controls, IDate inheritance, UTC/GMT date-time
  handling, names, missing/non-finite values, and explicit input boundaries.
- f21bd60: Add usage-ranked `debug()`, `undebug()`, `debugonce()`, and `isdebugged()` with
  evaluator-local function-object state, GNU R-shaped persistent and one-shot marks, and bounded
  closure stepping over the existing inline/Worker readline host bridge.
- f21bd60: Add a browser-owned graphics-device lifecycle with `dev.cur`, `dev.list`, `dev.off`, and
  `graphics.off`, including held-command flushing, graphical-parameter reset, and reopen behavior.
- f21bd60: Add isolated, configurable session environment variables with GNU R-compatible
  `Sys.getenv()`, `Sys.setenv()`, and `Sys.unsetenv()` behavior, including Worker transport, reset
  restoration, and unchanged `withr::with_envvar()` execution.
- f21bd60: Add the usage-ranked bounded `stats::lsfit()` least-squares surface.
- f21bd60: Add usage-ranked `strftime` formatting for recycled UTC/GMT date-time vectors,
  deterministic C-locale tokens, fractional seconds, names, non-finite values, timezone labels, and
  custom `as.POSIXlt` dispatch.
- f21bd60: Add usage-ranked `base::gzcon()` with bounded browser-native gzip reads and close-time
  writes over session files and immutable pure-R package resources.
- f21bd60: Add recycled common-type `pmin()` behavior with first-input attributes, exact
  missing-value removal, NA/NaN identity, zero-length results, factor boundaries, and
  fractional-recycling warnings.
- f21bd60: Add usage-ranked browser-native `convolve()` with circular, open, and filter modes, real
  and complex inputs, conjugation controls, multidimensional circular behavior, metadata
  propagation, and scalable radix-2/Bluestein Fourier paths.
- f21bd60: Add reusable `stats::interaction.plot` grouping, callback, rendering, axes, annotations,
  and legend behavior over the browser graphics command stream.
- f21bd60: Forward vector, expression, missing, and empty `matplot()` annotations through the shared
  browser graphics title contract.
- f21bd60: Normalize GNU-compatible punctuation identity escapes inside regular-expression bracket
  classes, expose the public `rbind.data.frame` method contract, and advance unchanged `latex2exp`
  evidence.
- f21bd60: Add usage-ranked `graphics::lines()` and exported `lines.default()` with package-owned S3
  dispatch, shared coordinate normalization, all documented plot types, missing-value path breaks,
  GNU R-shaped visibility and style rules, and bounded Worker, Canvas, PNG, and display-list output
  through the existing segment and point graphics journal.
- f21bd60: Add usage-ranked `base::l10n_info()` with GNU R's portable localization list contract and
  a truthful non-Windows browser profile reporting multi-byte UTF-8 text, including pure-R package
  and Worker coverage without host locale or codepage probing.
- f21bd60: Make additive curves inherit the active unexpanded linear or logarithmic window, expose
  the generic attribute-stripping `pmin.int` and `pmax.int` Base helpers, bind one-dimensional
  arrays with their dimension names, and convert mixed data frames through the standard numeric
  `data.matrix` path.
- f21bd60: Add GNU-shaped `methods::functionBody` reflection, preload split graphics encoders before
  runtime readiness to preserve offline evaluation, and promote unchanged logging 0.10-111 to scoped
  P7.
- f21bd60: Close the unchanged `lgr` 0.5.2 pure-R package at P7 with generic `format.default`,
  `tools::file_ext`, `strtrim`, optional-Suggests package-check classification, and recursive GNU R
  oracle evidence.
- f21bd60: Add usage-ranked `rep.int` with scalar and element-wise repeat counts,
  atomic/list/factor/expression results, attribute rules, internal S3 dispatch, coercion boundaries,
  and allocation guards.
- f21bd60: Implement usage-ranked matrix condition numbers through `kappa()`, including QR
  estimates, exact 2-norm results, direct 1- and infinity-norm paths, triangular controls, and
  `qr`/`lm` S3 methods.
- f21bd60: Add the usage-ranked R `capabilities()` callable with GNU R-compatible names and
  selection behavior plus deterministic false values for browser-unavailable graphics, profiling,
  network, and native host facilities.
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
- f21bd60: Add usage-ranked `base::find.package()` over the browser-owned package library registry,
  including GNU R-shaped attached-package order, vector and missing-package behavior, explicit
  library filters, immutable core and pure-R bundle roots, unchanged package self-discovery, and
  Worker coverage.
- f21bd60: Add usage-ranked `grDevices::pdf()` with recording-only `pdf(NULL)`, browser-native
  bounded PDF serialization, multi-page and numbered-page output, base-14 fonts, metadata, Flate
  compression, virtual-file lifecycle, GNU R differential evidence, and default Worker coverage.
- f21bd60: Add usage-ranked `base::pipe()` as a lazy, bounded connection over the explicit
  `systemCommand` host capability, including read/write status semantics, pure-R package use, and
  Worker execution.
- f21bd60: Add a genuine browser-owned DSC PostScript Level 2 device over the shared graphics
  journal and classify explicit host system-command requirements without granting ambient process
  authority.
- f21bd60: Add the frequency-ranked `graphics::pairs` S3 extension point used by rstan, including
  lazy forwarded arguments and an explicit boundary for the not-yet-supported default scatterplot
  matrix.
- f21bd60: Add generic `mget()`, a first-class `[[` primitive, and GNU R-compatible
  `mapply()`/`Map()` result names, enabling unchanged R6 2.6.1 shallow and recursive deep clone
  paths.
- f21bd60: Add GNU R-compatible `gl()` factor-pattern generation and a bounded atomic-column
  data-frame `merge()` subset with explicit/default keys, duplicate and missing-key matching, outer
  joins, sorting, suffixes, and Cartesian products.
- f21bd60: Add GNU R-compatible `readline()` with non-interactive defaults and an explicit
  asynchronous inline/Worker host adapter for pure-R package and browser input flows.
- f21bd60: Add usage-ranked `graphics::rect` with vectorized coordinate and style recycling,
  transparent fill/border handling, exact formals, graphics record/replay, pure-R package, Worker,
  and Canvas coverage.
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
- f21bd60: Add GNU R-compatible `trimws()` direction selection, configurable browser regex
  whitespace, missing-value propagation, common coercions, and character attribute retention.
- f21bd60: Render univariate and explicit single-panel regular time series through `plot.ts`, while
  retaining deterministic capability boundaries for true multi-panel and phase plots.
- f21bd60: Add usage-ranked `graphics::title()` annotations with session graphics parameters, Worker
  events, device rendering, and source-only package coverage.
- f21bd60: Add frequency-prioritized lazy `subset()` selection for vectors, lists, matrices, and
  data frames, plus GNU R-compatible function-position lookup past non-callable bindings.
- f21bd60: Add usage-ranked `base::unz()` with bounded browser-native stored and DEFLATE ZIP-member
  reads over session files and immutable pure-R package resources, including Worker and
  package-loading evidence.
- f21bd60: Add usage-ranked browser-native `kmeans()` clustering with finite vector, matrix, and
  data-frame inputs, explicit or deterministic session-random starts, `nstart` selection, four
  documented algorithm choices, standard result fields, and differential GNU R evidence.
- f21bd60: Add deterministic selected-Suggests dependency resolution and lock evidence while
  rejecting undeclared selections and pure-R/native boundary violations. Match GNU R connection
  access selection, mode-filtered inherited environment lookup, and `utils::combn()` callback
  simplification dimensions, advancing unchanged gsubfn package evidence without package-specific
  runtime behavior.
- f21bd60: Add usage-ranked `base::as.difftime()` with documented numeric and character interval
  construction, automatic and explicit units, names and missing values, exact GNU R 4.6 formals, and
  expand `difftime()` with automatic/minute/hour/week units, partial unit matching, attributes,
  names, and recycling warnings.
- f21bd60: Add frequency-prioritized `rm()`/`remove()` binding deletion with captured names,
  `list=`, explicit and inherited environments, warnings, and invisible NULL results.
- f21bd60: Add frequency-prioritized resettable `options()` and `getOption()` session state with
  lazy defaults and print-option integration.
- f21bd60: Add browser-native central Student-t probabilities and quantiles with recycled degrees of
  freedom, ordinary and log probabilities, lower and upper tails, boundary values, missingness,
  warnings, and metadata retention.
- f21bd60: Add GNU-compatible `graphics::plot.function` dispatch through the shared curve and
  graphics path, including callable evaluation, endpoint precedence, invisible coordinate results,
  graphical-control forwarding, and integer-valued `seq.int` coordinate storage.
- f21bd60: Add usage-ranked `RNGkind()` query and selection, extend `set.seed()` with kind controls,
  and provide an independently implemented default Mersenne-Twister/Inversion path plus selectable
  discrete samplers.
- f21bd60: Add usage-ranked `start()` with row-based origins, regular-time-series period/cycle
  coordinates, `ts.eps` grid recognition, decimal fallbacks, negative periods, and package-method S3
  dispatch.
- f21bd60: Add the GNU R-shaped Cauchy distribution family, including vectorized density,
  probability, quantile, and random generation over the evaluator-owned seeded random stream.
- f21bd60: Add usage-ranked `scale()` matrix standardization with column centering and scaling,
  explicit controls, missing and degenerate column behavior, matrix metadata, numeric data frames,
  and S3 dispatch.
- f21bd60: Add bounded GNU R-compatible `as.vector()` behavior for atomic modes, factors, recursive
  containers, owned language values, data frames, NULL, missing values, coercion warnings, and
  attribute removal.
- f21bd60: Preserve exact per-string bytes and R encoding marks across character operations,
  replacement, subsetting, and XDR serialization, and add `Encoding`, `Encoding<-`, `enc2native`,
  and `enc2utf8`.
- f21bd60: Add the usage-ranked `stats::weights()` S3 generic required by measured loo and posterior
  calls, including default exact/partial component extraction, lazy dots, `na.exclude` restoration,
  existing weighted-lm access, and package-owned method dispatch.
- f21bd60: Add reusable `grDevices::colorConverter`, `colorspaces`, and `rgb2hsv` behavior, custom
  converter routing, GNU-compatible structural attribute updates, explicit non-callable capability
  bindings, and shared static geometry and serialization utilities for browser graphics devices.
- f21bd60: Add browser-owned SVG and uncompressed/LZW TIFF devices, hypergeometric probability
  tails, recursive grid grob lists, and generic grid drawing with executable GNU R differential
  evidence.
- f21bd60: Add the usage-ranked `anyDuplicated` S3 generic, default atomic/list behavior, data-frame
  row comparison, directional scanning, incomparables, and package-defined method dispatch.
- f21bd60: Add GNU R-shaped `stats::filter()` convolution and recursive time-series filtering,
  including matrix series, circular boundaries, missing-value propagation, initial recursive state,
  and pure-R package loading evidence.
- f21bd60: Add a session-local `methods::setAs` coercion registry and `methods::as` dispatch,
  including inherited source classes, core constructor fallback, identity coercions, namespace
  access, and the package-defined IDate/ITime conversion shapes measured in data.table.
- f21bd60: Add `rev()` and the coherent `cumsum()`/`cumprod()`/`cummax()`/`cummin()` family with GNU
  R types, attributes, missing propagation, complex arithmetic, and integer-overflow warnings.
- f21bd60: Add browser-native numeric `predict.loess` support for serialized pre-fitted models,
  including normalized local polynomial reconstruction and S3 dispatch. Advance the compatibility
  profile with source-blind P7 evidence for unchanged dichromat 2.0-1 and freeze RUnit 0.4.33.1 as
  the next unopened holdout.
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
- f21bd60: Add usage-ranked `methods::representation` for legacy S4 parent and slot declarations,
  including duplicate/type validation, namespace access, and the measured data.table
  class-definition path. Decode backtick-delimited named call arguments in the normalized AST.
- f21bd60: Add reusable non-central chi-square, F, and Student-t probability semantics plus
  `graphics::points.formula`, and carry the unchanged pwr 1.3-0 source package through the generic
  browser-admissible package-check pipeline.
- f21bd60: Add owned closure `formals()` inspection and lazy `replicate()` evaluation with atomic,
  matrix, array, and unsimplified-list result shapes.
- f21bd60: Add usage-ranked `base::replace()` with immutable atomic, matrix, factor, list, pairlist,
  data-frame, named-extension, `NULL`-materialization, recycling, and resource-bounded subset
  replacement paths.
- f21bd60: Add usage-ranked `stats::ts.plot()` with equal-frequency time-grid alignment, gap-aware
  browser graphics, recycled `gpars` styles, dynamic `par("usr")`, pure-R package execution, and
  default Worker/Canvas coverage.
- f21bd60: Match GNU R transpose behavior for one-dimensional arrays and dimname-axis labels, and
  carry the unchanged Metrics 0.1.4 source package through the generic browser-admissible
  package-check pipeline.
- f21bd60: Add direct `all.equal.numeric` behavior and methods generic-registration introspection.
  Advance the compatibility profile with source-blind P7 evidence for unchanged RUnit 0.4.33.1 and
  freeze ica 1.0-3 as the next unopened holdout.
- f21bd60: Add usage-ranked `reorder()` factor scoring and stable level/code reordering with ordered
  controls, missing and unused groups, score-array metadata, forwarded callable arguments, and S3
  dispatch.
- f21bd60: Add GNU R-compatible `intToUtf8()` conversion for combined and elementwise output,
  coercible inputs, missing or invalid code points, supplementary characters, and opt-in surrogate
  pairs.
- f21bd60: Add GNU-compatible inherited `as.data.frame.data.frame` fallback while preserving
  data-frame contents, row names, and unrelated attributes and retaining more-specific S3 method
  precedence.

  Advance the unchanged source-blind countrycode 1.9.0 artifact through every applicable generic
  package check and an independently authored conversion scenario to scoped P7.

- f21bd60: Add bounded browser-native `regexpr()`, `gregexpr()`, and `regmatches()` support with
  character locations, match-length metadata, zero-width matching, missing values, names, and
  inverse gaps.
- f21bd60: Add frequency-prioritized vectorized `round()` semantics with exact ties-to-even decimal
  rounding, complex values, missingness, signed zero, and attribute preservation.
- f21bd60: Add GNU R-compatible `lag()` time-coordinate shifting for owned vectors, lists, matrices,
  arrays, and existing time series, including offset rounding warnings, attribute preservation, and
  lazy custom S3 method dispatch.
- f21bd60: Add `as.factor()` with numeric level ordering and grouped `ave()` transformation with
  multiple grouping vectors, missing-group retention, callable names, type promotion, and
  attribute-preserving replacement.
- f21bd60: Add stable `intersect()`, `setdiff()`, and `union()` behavior for atomic vectors,
  factors, lists, data-frame columns, missing values, NULL identities, common-type matching, and
  attribute-free result shapes.
- f21bd60: Add the frequency-ranked `stats::nlm` vertical slice with lazy objective arguments,
  analytic or finite-difference derivatives, bounded BFGS minimization, optional Hessians, and GNU
  R-shaped results and convergence codes.
- f21bd60: Add usage-ranked `sample.int()` with exact fixed-seed integer sampling, replacement,
  no-replacement, hash, weighted, and large-population paths, plus the `.Machine` constants required
  by observed package code.
- f21bd60: Add browser-native exponential and central Student-t density semantics. Advance the
  compatibility profile with source-blind P7 evidence for unchanged ica 1.0-3 and freeze proto 1.0.0
  as the next unopened holdout.
- f21bd60: Add GNU R-shaped `utils::packageDescription()` access to validated source-package
  DESCRIPTION metadata and bounded core-package fields without loading package namespaces.
- f21bd60: Add usage-ranked `drop()` for the measured matrixStats and posterior array paths,
  including singleton-axis removal, adjusted named dimensions, scalar/vector naming rules,
  zero-length axes, and custom class and attribute preservation.
- f21bd60: Add frequency-prioritized tolerant recursive `all.equal()` comparisons and scalar
  `isTRUE()`/`isFALSE()` predicates.
- f21bd60: Add usage-ranked hexadecimal integer modes with GNU R-compatible construction,
  formatting, subsetting, printing, and 32-bit bitwise methods.
- f21bd60: Match unique partial `newdata` names in linear-model prediction and keep extreme expanded
  logarithmic plot windows within GNU R's finite graphics range.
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
- f21bd60: Add vectorized UTC/GMT `ISOdate()` construction and bounded atomic `expand.grid()`
  data-frame generation with Cartesian ordering, factor controls, list inputs, and output-dimension
  metadata.
- f21bd60: Add list/data-frame `within()` data-mask mutation and vectorized real/complex `sin()`
  semantics, including GNU R-compatible column ordering, NULL handling, metadata, missingness, and
  domain warnings.
- f21bd60: Index installed source-package vignettes at build time and expose GNU R-shaped
  `utils::vignette()` catalog and topic lookup through browser-owned package resources in inline and
  Worker sessions. Raise the enforced Worker gzip budget by 1 KiB to retain validation and GNU R
  edge behavior.
- f21bd60: Add a deterministic browser-native `utils::sessionInfo()` shape for package code that
  inspects the runtime platform, locale, random-number kinds, attached core packages, and target R
  version.
- f21bd60: Implement GNU-compatible `match(incomparables=)` behavior for atomic and recursive
  vectors, including common character coercion, missing values, legacy `FALSE`, and exact public
  formals.
- f21bd60: Add GNU R-compatible trailing `data.frame()` controls and explicit row-name construction,
  enabling unchanged RColorBrewer 1.1-3 installation, metadata, palette, and warning execution.
- f21bd60: Add usage-ranked `match.arg()` choice normalization with exact and partial matching,
  several-choice selection, original choice types/names, NULL behavior, and owned caller-formal
  default inference.
- f21bd60: Add usage-ranked `gc()` and adjacent `gcinfo()` over a deterministic census of the
  reachable NativR R-value graph, including GNU R-shaped reports, resettable maxima, verbose output,
  and shared `system.time(gcFirst)` collection accounting without claiming access to the host
  JavaScript heap.
- f21bd60: Add usage-ranked `withVisible` with single-evaluation visibility capture for assignments,
  invisible calls, dynamic evaluation, nested results, lazy forwarded promises, and already-forced
  promises.
- f21bd60: Add browser-owned `file.info()`, `file.mode()`, `file.mtime()`, and `file.size()`
  metadata for session files, directories, and immutable package resources, with GNU R-shaped
  classes and missing rows.
- f21bd60: Add delayed function-exit handlers with GNU R 4.6 ordering, replacement, clearing,
  error-path, and visibility behavior, plus attribute-preserving `I()` class marking.
- f21bd60: Add metadata-preserving real `floor()` and factor-aware `split()` grouping across
  vectors, lists, matrices, expressions, pairlists, and data-frame rows.
- f21bd60: Add GNU R-compatible numeric `cut()` interval factorization with explicit and automatic
  breaks, boundary controls, default/custom/disabled labels, ordered factors, missingness, and lazy
  custom S3 method dispatch.
- f21bd60: Add the browser-owned `datasets::attitude` resource, central `stats::pf` probabilities,
  GNU-compatible matrix-extent binding semantics, and unchanged `stargazer` package evidence.
- f21bd60: Add usage-ranked `base::Sys.which()` with a default-deny, snapshotted
  `createR({ executablePaths })` allow-list shared by inline, Worker, Playground, and pure-R package
  execution.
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
- f21bd60: Add a browser-owned PNG file device, multi-device lifecycle support, deterministic
  software rasterization, standards-compliant PNG encoding, and raw-byte reads from virtual files.
- f21bd60: Add usage-ranked `IQR()` and extend `quantile()` across GNU R types 1 through 9,
  including coercion, missingness, empty and non-finite inputs, and attribute-removal behavior.
- f21bd60: Add frequency-prioritized strict recursive `identical()` comparison across NativR's owned
  value model and documented comparison controls.
- f21bd60: Add usage-ranked `sink()` and `sink.number()` with persistent output/message diversion,
  shared `capture.output()` ordering, bounded browser-memory connections, and pure-R Worker
  coverage.
- f21bd60: Admit large default `smooth.spline` inputs through a bounded deterministic knot basis
  while preserving full observation, fitted-value, leverage, and prediction shapes. Explicit knot
  requests above the browser resource budget remain deterministic boundaries.
- f21bd60: Add usage-ranked `qlogis()` logistic quantiles with stable ordinary and log
  probabilities, lower/upper tails, location/scale recycling, boundary behavior, warnings, and
  metadata retention.
- f21bd60: Add usage-ranked `graphics::polygon()` area fills with recycled fill and border styles,
  missing-value polygon splitting, matrix/list coordinates, Canvas rendering, and bounded
  display-list record/replay.
- f21bd60: Add generic `split<-` replacement with S3 dispatch across browser-owned vector, matrix,
  list, and data-frame values; admit and validate `plot.default(las=)`; expose `stats::ave` from its
  GNU R namespace; and decode standard ASCII aliases in bounded version-3 serialized package data.

  Use those reusable foundations to advance unchanged vipor 0.4.7 through all applicable package
  checks and an independent GNU R-matched scenario spanning all 13 exports to scoped P7, without
  package-specific rewriting or relaxed resource limits.

- f21bd60: Add reusable `uniroot` endpoint semantics, GNU-shaped `stats::ecdf` closures and S3
  plots, browser-native `graphics::rug`, and RGBA `grDevices::adjustcolor`. Advance the
  compatibility profile with source-blind P7 evidence for unchanged stabledist 0.7-2 and freeze
  formula.tools 1.7.1 as the next unopened holdout.
- f21bd60: Close reusable model-frame, QR transformation, triangular solve, generic
  terms/model-matrix, and lazy `matplot` panel lifecycle contracts exposed by the unchanged `pls`
  pure-R package holdout.
- f21bd60: Add usage-ranked `base::system2()` with GNU R-shaped formals, structured command
  arguments, environment entries and stream redirections, capture/status/timeout behavior, unchanged
  pure-R package execution, and inline plus default-Worker host-policy coverage.
- f21bd60: Add usage-ranked `trunc` with toward-zero numeric behavior, attribute and missing-value
  handling, eager default dots, direct and Math-group S3 dispatch, and data.table's measured ITime
  method seam.
- f21bd60: Add environment deparsing, `eapply()`, and expression-preserving S3 subset dispatch.
  Advance the compatibility profile with source-blind P7 evidence for unchanged proto 1.0.0 and
  freeze NLP 0.3-3 as the next unopened holdout.
- f21bd60: Add GNU R-compatible `sys.call()` inspection for current, absolute, and relative R-syntax
  closure frames with owned language values, bounded frame-index coercion, and coercion warnings.
- f21bd60: Run unchanged, digest-pinned `generics 0.1.4` and `withr 3.0.3` source packages as
  external compatibility proofs. Add call-rooted replacement, closure formal and environment
  replacement, `bquote()` substitution, mixed language/list combination, list-backed environments,
  dynamic caller frames, hook registration, closure-like builtin formals, and a session-scoped
  `graphics::par()` subset used by generated pure-R state wrappers.
- f21bd60: Add owned closure-body inspection and recursive/shallow `unlist()` behavior with type
  promotion, nested names, factor-level union, raw/complex values, and pairlists.
- f21bd60: Add usage-ranked `end()` time-series endpoint semantics with row-shaped defaults,
  period/cycle coordinates, configurable tolerance, metadata validation, and custom S3 dispatch.
- f21bd60: Add usage-ranked environment-to-list conversion with S3 dispatch, local binding
  enumeration, hidden-name and ordering controls, hash-aware unsorted order, and lazy-promise
  forcing.
- f21bd60: Add usage-ranked browser-native `chull()` convex-hull selection with clockwise boundary
  indices, paired and recycled coordinates, matrix/data-frame/complex input forms, degenerate
  shapes, and finite-coordinate validation.
- f21bd60: Add usage-ranked `utils::object.size()` with deterministic GNU R 4.6-shaped 64-bit object
  accounting, character sharing, recursive values, attributes, language objects, closures,
  environment boundaries, and `object_size` formatting and printing across legacy, IEC, and SI
  units.
- f21bd60: Add usage-ranked `utils::download.file()` over the explicit bounded URL adapter and
  browser-session file store, including source-only package and Worker execution.
- f21bd60: Preserve GNU-compatible one-dimensional array and table metadata through sorting and
  scalar or empty subsetting, and add generic `charmatch()` exact, ambiguous-partial, coercion,
  `nomatch`, warning, and formal-argument behavior.

  Use those reusable Base semantics to advance unchanged dynamicTreeCut 1.63-1 through every
  applicable package check and an independent GNU R-matched scenario spanning all six exports to
  scoped P7, without package-specific rewriting or relaxed resource limits.

- f21bd60: Add frequency-prioritized deterministic `interactive()` behavior for browser and Worker
  sessions.
- f21bd60: Add usage-ranked `jitter()` numeric perturbation through the session-local RNG with
  automatic and explicit scales, constant and non-finite inputs, lazy factor handling, and metadata
  preservation.
- f21bd60: Add usage-ranked `base::.Call()` through an explicit typed native/Wasm adapter.
  Applications register cloneable module/routine metadata, receive data-only R snapshots through
  inline or Worker execution, and return a validated bounded snapshot. The default remains
  capability-free, while `getLoadedDLLs()` now reports only explicitly registered modules.
- f21bd60: Extend the usage-ranked linear-model path with weighted QR covariance, `vcov()`,
  `confint()`, and `df.residual()`, including singular fits, parameter selection, model-free fit
  objects, dimnames, perfect-fit warnings, and S3 dispatch.
- f21bd60: Add the frequency-ranked `grDevices::heat.colors` HSV palette with fractional length
  coercion, optional alpha bytes, reversal, empty palettes, namespace access, and bounded input
  validation.
- f21bd60: Add the usage-ranked browser-native `strwrap()` paragraph wrapper.
- f21bd60: Add usage-ranked `as.raster` and `is.raster` support for ragg capture matrices, grayscale
  vectors, RGB(A) arrays, raster identity, custom S3 methods, and the existing browser RGBA command
  path.
- f21bd60: Add usage-ranked `utils::type.convert` with the measured data.table split-column path, S3
  default, list, and data-frame methods, logical/integer/double/complex inference, factor/character
  fallback, decimal and missing-string controls, matrix shape retention, and bounded validation.
- f21bd60: Add usage-ranked `stats::rlnorm()` with historical Inversion-RNG sequence compatibility,
  vectorized log-scale parameters, zero-deviation point masses, missing/domain warnings, namespace
  access, and bounded output.
- f21bd60: Add type-promoting `append()` across atomic, list, factor, pairlist, expression, and
  matrix shapes, plus metadata-preserving real/complex `cos()` with missingness and domain-warning
  behavior.
- f21bd60: Add browser-native `rgb()` and the usage-ranked `col2rgb()` color conversion surface.
- f21bd60: Add lazy data-mask `transform()` behavior and attribute-aware `tail()` selection for
  vectors, lists, expressions, matrices, and data frames.
- f21bd60: Add usage-ranked `grDevices::dev.hold()` and `dev.flush()` with nested browser-device
  hold levels, cross-evaluation graphics buffering, bounded pending raster memory, and ordered
  release when the hold level returns to zero.
- f21bd60: Add usage-ranked `as.ordered()` coercion with the measured generics character-vector
  path, ordered factor identity, unused-level dropping, name preservation, package-defined S3 method
  forwarding, and the `letters` constant required by the measured call.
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
- f21bd60: Add usage-ranked `base::write()` with GNU R column layout, atomic-storage formatting,
  append and connection behavior, bounded browser-memory targets, and unchanged pure-R
  package/Worker evidence. Align `cat()` final-newline behavior when its separator vector contains a
  newline.
- f21bd60: Choose the smaller symmetric Gram matrix for real rectangular singular-value
  decompositions and complete requested left and right singular-vector bases deterministically. This
  keeps wide inputs within bounded browser allocation while preserving reconstruction and
  orthogonality contracts.

  Use the shared SVD path to advance unchanged corpcor 1.6.10 through every applicable generic
  package check and an independent GNU R-matched scenario spanning all 29 exports to scoped P7,
  without package-specific rewriting or relaxed resource limits.

- f21bd60: Add usage-ranked `sQuote()` support for httr's measured request-URL logging calls, with
  deterministic C-locale defaults, explicit UTF-8 and TeX styles, custom quote pairs, owned-value
  coercion, option integration, and bounded output.
- f21bd60: Add the usage-ranked `stats::family()` S3 generic seam for distributional's measured
  `family(dist)` call shape, with lazy dots, ordered class/default dispatch, and explicit boundaries
  for package-owned distribution methods.
- f21bd60: Add usage-ranked `utils::glob2rx()` with rprojroot's measured `DESCRIPTION` pattern,
  vectorized wildcard conversion, anchored and optionally trimmed expressions, coercion, attribute
  removal, logical controls, and bounded browser-only execution.
- f21bd60: Implement usage-ranked formula cross-tabulation through `xtabs()`, including factor and
  character axes, weighted and matrix responses, subsets, missing-value controls, and table
  metadata.
- f21bd60: Add generic `nargs()`, S3 merge/subset/date dispatch, `%OS`/`%z` time parsing,
  `write.dcf()`, and character sequence endpoints. Advance the compatibility profile with
  source-blind P7 evidence for unchanged NLP 0.3-3 and freeze timeSeries 4052.112 as the next
  unopened holdout.
- f21bd60: Add usage-ranked `grDevices::recordPlot()` and `replayPlot()` with a bounded,
  independently owned browser display list, same-session page/window/raster replay, hold/flush
  integration, and explicit boundaries for external recorded-plot formats and package reloading.
- f21bd60: Add the usage-ranked `utils::View()` browser vertical slice measured in rstudioapi,
  including owned data-frame coercion, character-formatted tabular events, inline and Worker
  callbacks, output budgeting, custom `as.data.frame` dispatch, and Playground table rendering.
- f21bd60: Add usage-ranked `stats::ppoints()` with posterior's measured quantile-grid call shape,
  documented default offsets, observation-vector lengths, numeric and complex offsets, recycling and
  attributes, lazy nonpositive results, and browser allocation guards.
- f21bd60: Add usage-ranked `base::chol()` and `chol.default()` with posterior's measured `rvar` S3
  extension point, independent upper-triangular real Cholesky factorization, positive-semidefinite
  pivot/rank support, data-frame coercion, dimnames, lazy dots, and bounded error handling.
- f21bd60: Add usage-ranked `graphics::segments()` with posterior's measured vertical-interval
  example, vectorized coordinate and style recycling, missing and non-finite omission, Worker-safe
  graphics events, Canvas rendering, and owned display-list record/replay support.
- f21bd60: Add usage-ranked `stats::pnorm()` with posterior's measured vectorized-mean example,
  recycled real arguments, lower and upper ordinary/log tails, longest-input attributes, point-mass
  and missing/domain behavior, and independently implemented far-log-tail evaluation.
- f21bd60: Add a browser-native `graphics::legend()` slice for the measured zoo call shapes,
  including device-independent Worker events, Canvas rendering, bounded display-list record/replay,
  and an invisible GNU R-shaped geometry result.
- f21bd60: Add usage-ranked `make.names()` with deterministic C-locale syntax repair,
  legal-name-first uniqueness, and the measured tibble formula-based custom name-repair callback.
- f21bd60: Add the usage-ranked `path.expand()` slice and its earlier high-reach `file.path()`
  dependency measured in diffobj, with vectorized browser path composition, strict expansion inputs,
  attribute removal, bounded output, and a documented rule that leaves leading tildes unchanged
  because no host home directory is exposed.
- f21bd60: Add versioned RNG default selection for the usage-ranked zoo R 3.5 examples, including
  historical Rounding warnings, previous-kind return values, and an explicit pre-R-1.7 generator
  boundary.
- f21bd60: Add usage-ranked `stats::rgamma()` with posterior's measured scalar shape/rate examples,
  vectorized parameters, rate/scale validation, deterministic session reseeding, distribution
  moments, degenerate limits, and missing/domain behavior.
- f21bd60: Add the usage-ranked `simplify2array()` list-to-array utility.
- f21bd60: Add a provenance-audited browser-owned `LifeCycleSavings` dataset and reusable `plot.lm`
  rendering for the four standard default regression diagnostic panels, with flat, recursive,
  integration, and unchanged-package evidence plus explicit Cook's-distance capability boundaries.
  Also admit independently authored core-package example manifests through `utils::example()`,
  starting with a browser-owned arrows demonstration that preserves reusable global side effects.
  Add the complete independently published `Puromycin` table through the generic declarative
  datasets path, with exact types, factor levels, values, dimensions, aggregates, and namespace
  identity. Add a reusable bounded nonlinear least-squares and profile vertical slice for ordinary
  two-sided numeric formulas, plus non-persistent `plot.default(mgp=)` validation. Unsupported
  algorithms, model-frame controls, bounds, trace output, and wider profile semantics fail
  explicitly. Add an independently authored core `stats::lm.influence` example resource that
  constructs the documented `lm.SR` side effect through ordinary `lm` and `lm.influence` calls. Add
  the complete browser-owned `datasets::state` family through one generic multi-object data
  resource, including names, abbreviations, area, compact map centers, Census divisions and regions,
  and the historical `state.x77` matrix with exact flat, recursive, and integration evidence. Add
  the complete fixed `datasets::sunspots` series through the generic declarative data path, accept
  standard `xaxt` and `yaxt` controls in time-series plots, and support fractional two-component
  coordinates in `window()`. Add the complete fixed `datasets::EuStockMarkets` multivariate time
  series through the generic core data path, and isolate trusted static data-topic initialization
  budgets so large resources cannot consume the budget of unrelated topics while user evaluation
  limits remain unchanged. Support GNU R's optional Unix-epoch origin for numeric `as.POSIXct()`,
  including storage and attribute preservation, reusable character/Date/POSIXct/numeric origins,
  NA/NaN/infinity behavior, and exact recycling diagnostics. Date and POSIXct axis methods now also
  recognize forwarded missing format promises without forcing them, carrying the unchanged `sfsmisc`
  `p.ts` example to completion.

### Patch Changes

- f21bd60: Route `abbreviate()` inputs through GNU-shaped `as.character` coercion and close the
  unchanged plotmo multi-predictor package-check scenario.
- f21bd60: Synchronize logarithmic plot axis parameters and expose state-aware logarithmic axTicks
  values.
- f21bd60: Extend the browser-native `density.default()` estimator with the variance-standardized
  Epanechnikov kernel and its canonical kernel roughness value.
- f21bd60: Expand fitted linear-model coefficients over original factor levels through
  `stats::dummy.coef.lm`.
- f21bd60: Report atomic formatting widths and fixed or exponential numeric display modes with
  `format.info`.
- f21bd60: Render resolved help topics as browser-owned PDF files and recognize the documented stats
  `Normal` topic so unchanged pure-R package help workflows can observe their generated output
  generically. Also make `getElement` bypass S3 `[[` dispatch and perform GNU-compatible exact
  extraction.
- f21bd60: Honor `xaxt` and `yaxt` axis suppression in browser histogram drawing while preserving
  inline graphics-state neutrality and plot-disabled laziness.
- f21bd60: Add reusable `stats::ksmooth` box and normal kernel regression with sorted explicit
  points and generated evaluation grids.
- f21bd60: Compare language objects in `all.equal` by their GNU-shaped deparsed calls while
  preserving structural `identical` semantics, allowing generically constructed and parsed calls to
  compare equally without package-specific handling.
- f21bd60: Support logical and numeric `format(..., scientific=)` controls, including integer
  penalties and the session `scipen` default, through the shared atomic formatting path.
- f21bd60: Accept GNU R-shaped `major`/`minor` metadata lists in `package_version()` and construct
  the corresponding `R_system_version` object without widening ordinary list coercion.
- f21bd60: Support language and expression-vector inputs across `mapply`, `Map`, and `.mapply`,
  including GNU-compatible call-entry naming and character rendering needed by unchanged pure-R
  packages.
- f21bd60: Expose the locked, zero-argument browser-owned `R_compiled_by()` compatibility binding
  with the portable GNU R result shape and explicit NativR toolchain labels.
- f21bd60: Expose the provenance-audited `datasets::iris3` array through the generic browser-owned
  package-data path, derived from the independently licensed Iris resource with GNU-compatible
  values, dimensions, and dimension names.
- f21bd60: Apply Math group generics column-wise to numeric-alike data frames, dispatch `is.numeric`
  methods, and account large colon kernels in bounded chunks while retaining deterministic resource
  guards.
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

- f21bd60: Add a browser-native numeric single-condition `graphics::coplot` slice with GNU R
  differential evidence and advance unchanged gridGraphics package checks to the missing
  `datasets::quakes` gate.
- f21bd60: Expose locked zero-argument `La_version()` and `La_library()` metadata for the bundled
  LAPACK 3.12.1 WebAssembly numerical backend.
- f21bd60: Add GNU-compatible `getExportedValue()` namespace reflection for character and namespace
  inputs, including exported-binding validation, callable formals, and deterministic namespace
  diagnostics.
- f21bd60: Expose the locked zero-argument `pcre_config()` compatibility surface for NativR's
  browser Unicode regular-expression backend.
- f21bd60: Accept GNU R's `readLines(encoding = "native")` alias under NativR's deterministic
  browser-native UTF-8 contract and preserve GNU-compatible returned character encoding marks.
- f21bd60: Dispatch primitive `as.integer()` calls through package-defined S3 methods before
  applying the default atomic coercion path, including forwarded method arguments and S4 method
  selection.
- f21bd60: Add the generic exported `tools::assertError` contract with lazy error capture, class
  filtering, invisible condition-list results, diagnostics, and optional message output.
- f21bd60: Evaluate `stopifnot(exprs = { ... })` blocks and explicit expression objects generically
  with GNU-compatible short-circuiting, diagnostics, locality, and argument exclusivity.
- f21bd60: Admit GNU R-shaped scalar `xpd` controls in `plot.default` without persisting inline
  graphics state.
- f21bd60: Expose the locked, zero-argument browser-owned `extSoftVersion()` compatibility binding
  with the complete GNU R name shape and honest bundled bzip2 availability metadata.
- f21bd60: Add independently licensed browser-owned `stackloss` projections and the complete
  `airquality` data frame through the generic `datasets` resource path.
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
- Updated dependencies [f21bd60]
  - @nativr/runtime@0.1.0
