# @nativr/protocol

## 0.1.0

### Minor Changes

- f21bd60: Add bounded browser-memory `save()`/`load()` workspaces and application-supplied pure-R
  package bundles with DESCRIPTION/NAMESPACE validation, dependency-ordered namespaces, imports,
  exports, S3 registration, lifecycle hooks, Worker transport, and `library()`/namespace APIs.
- f21bd60: Add deterministic build-time installation for pure-R source directories, tarballs, and
  CRAN-like repositories, with dependency locks, version checks, immutable resources, virtual
  `system.file()` paths, package identity lookup, Collate/platform/portable-encoding handling,
  repository digest verification, and an unchanged external package proof.
- f21bd60: Add usage-ranked `graphics::points()` support for zoo's documented S3 extension point and
  browser graphics, including vectorized plotting symbols and styles, coordinate-container inputs,
  missing point omission, Worker transport, Canvas rendering, and bounded display-list replay.
- f21bd60: Add usage-ranked `graphics::text()` support for zoo's rotated plot labels, including S3
  dispatch, coordinate and style recycling, Worker transport, Canvas rendering, and bounded
  display-list replay.
- f21bd60: Add generic documented LazyData name mapping, GNU-shaped `format.pval()`, line-end
  semantics and device rendering, recursive plotmath labels, plot title controls, zero-row
  data-frame behavior, and unchanged `diagram` package evidence.
- f21bd60: Add browser-native `graphics::filled.contour()` with generic scalar-band geometry, Worker
  viewport transport, compound-ring Canvas/raster/vector rendering, and unchanged `shape` package
  evidence.
- f21bd60: Add isolated, configurable session environment variables with GNU R-compatible
  `Sys.getenv()`, `Sys.setenv()`, and `Sys.unsetenv()` behavior, including Worker transport, reset
  restoration, and unchanged `withr::with_envvar()` execution.
- f21bd60: Add usage-ranked `utils::browseURL()` with R-function dispatch, suppression, bounded
  virtual-file snapshots, and an inert Worker-safe host navigation-request API.
- f21bd60: Add usage-ranked `base::pipe()` as a lazy, bounded connection over the explicit
  `systemCommand` host capability, including read/write status semantics, pure-R package use, and
  Worker execution.
- f21bd60: Add GNU R-compatible `readline()` with non-interactive defaults and an explicit
  asynchronous inline/Worker host adapter for pure-R package and browser input flows.
- f21bd60: Add usage-ranked `base::socketConnection()` through an explicit bounded duplex
  inline/Worker host adapter, including timeout, lifecycle, pure-R package, Playground, and GNU R
  compatibility evidence.
- f21bd60: Add usage-ranked `base::system()` through a fail-closed, explicitly configured host
  command handler, including GNU R 4.6 formals and validation, captured output and status behavior,
  bounded inline and Worker request/result transport, pure-R package invocation, and a virtual
  allow-listed Playground example without implicit shell or process access.
- f21bd60: Add usage-ranked `base::Sys.which()` with a default-deny, snapshotted
  `createR({ executablePaths })` allow-list shared by inline, Worker, Playground, and pure-R package
  execution.
- f21bd60: Add GNU R-shaped lazy `url()` connections through an explicit bounded inline/Worker byte
  adapter, including pure-R package, gzip, Playground, and differential compatibility evidence.
- f21bd60: Add usage-ranked `graphics::polygon()` area fills with recycled fill and border styles,
  missing-value polygon splitting, matrix/list coordinates, Canvas rendering, and bounded
  display-list record/replay.
- f21bd60: Add usage-ranked `base::.Call()` through an explicit typed native/Wasm adapter.
  Applications register cloneable module/routine metadata, receive data-only R snapshots through
  inline or Worker execution, and return a validated bounded snapshot. The default remains
  capability-free, while `getLoadedDLLs()` now reports only explicitly registered modules.
- f21bd60: Add usage-ranked `graphics::segments()` with posterior's measured vertical-interval
  example, vectorized coordinate and style recycling, missing and non-finite omission, Worker-safe
  graphics events, Canvas rendering, and owned display-list record/replay support.
- f21bd60: Add a browser-native `graphics::legend()` slice for the measured zoo call shapes,
  including device-independent Worker events, Canvas rendering, bounded display-list record/replay,
  and an invisible GNU R-shaped geometry result.
