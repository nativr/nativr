# Security model

Evaluated R source can access only installed runtime values and builtins. It has no binding for
`window`, `document`, `globalThis`, fetch, storage, filesystem APIs, the host process environment,
module loading, arbitrary host functions, or network sockets. `createR({ environmentVariables })`
may admit an explicit string map into one evaluator-owned session; `Sys.getenv()`, `Sys.setenv()`,
and `Sys.unsetenv()` can inspect or mutate only that map, and reset restores the construction-time
snapshot. `createR({ executablePaths })` may separately admit an immutable executable-name/path
allow-list for `Sys.which()`; it does not inspect PATH, PATHEXT, filesystem state, or grant process
execution. The bootstrap runtime emits no telemetry and performs no evaluation-time network request.

NativR interprets normalized AST nodes. It does not generate JavaScript or call
`eval`/`new Function`. A build-time CSP guard removes generic Emscripten EM_ASM/EM_JS dynamic-code
fallbacks from the pinned web-tree-sitter browser bundle and the browser audit rejects their
reappearance. Inline Node tests use the upstream module, but the dormant fallback is not reached by
the pinned grammar.

Function debugging reuses only the explicit `createR({ readline })` string exchange. Debug marks
remain evaluator-local weak object-identity state, prompts and traces are charged to the ordinary
output limit, and the current command parser accepts only a fixed next/continue/finish/Q vocabulary;
it does not execute host JavaScript or arbitrary generated code.

Internal names live in `Map`; public output uses arrays and typed snapshots. No untrusted name is
assigned to an ordinary JavaScript prototype-bearing record. Resource limits and Worker termination
reduce accidental hangs. NativR does not claim a formally verified hostile-code sandbox; host
applications should retain origin isolation and browser security controls.

Nested `capture.output()` frames retain selected textual events only in evaluator-owned memory and
enforce the same byte ceiling before constructing a result vector or writing a supported virtual
target. File-connection targets resolve only through the evaluator's opaque session map, so capture
cannot become an implicit filesystem escape.

`tempdir()`, `tempfile()`, `file()`, `gzcon()`, `file.exists()`, `file.remove()`, `readChar()`,
`read.dcf()`, line I/O, `cat()`, `capture.output()`, `dput()`, `dget()`, and `unlink()` expose only
opaque session-memory or immutable package paths. The mutable file/connection maps are owned by the
evaluator, cleared on reset/disposal, limited by output-byte and vector budgets, and never resolve a
path through browser or operating-system APIs. Connection records use object identity as well as an
integer slot, so user-constructed classed integers cannot forge a live handle. `dget()` can parse
only text previously produced by the same session's bounded serializer. `readLines()` and read-only
connections may additionally decode reviewed package-bundle bytes; `gzcon()` admits only bytes
already reachable through such a handle, bounds both compressed and decompressed representations,
and uses browser-standard streams. Package writes and host paths are rejected before lookup.
`file.remove()` deletes only closed ordinary session files; it cannot remove an open connection,
directory, runtime/package resource, or anything resolved outside the owned virtual roots.
`readChar()` can consume only a supplied raw vector or bytes already admitted to those roots and
connection records; it cannot resolve a host path or initiate a network request without the existing
explicit URL capability.

`read.dcf()` parses only text already reachable through that virtual file/connection capability.
Record count, result cells, text bytes, and cooperative work remain under evaluator limits;
malformed records fail locally and never delegate to a host parser. DCF fields remain inert strings
and are not interpreted as paths, URLs, package-install instructions, or executable code.

GNU R XDR serialization is decoded directly from raw vectors or the same closed virtual-file
capability set. Input bytes, decompressed bytes, nesting, vector lengths, references, and result
allocation are bounded before use. Gzip uses browser-standard streams; unsupported compression,
native-endian/ASCII streams, graph types, and malformed references fail without falling through to
host libraries. Package `.rda` and `R/sysdata.rda` bytes are immutable reviewed bundle resources.

Character encoding metadata is evaluator-owned data, not authority to invoke a host codec or read
locale state. Exact stored bytes and four canonical marks are length-bounded with their vector;
conversion uses deterministic in-process UTF-8/Latin-1 rules and never falls through to `iconv`, an
operating-system API, or a network service.

`l10n_info()` is likewise a constant projection of the browser runtime contract, not a host probe.
It reveals no language preference, regional setting, system codepage, installed locale, user name,
or operating-system identity. Its `codeset = "UTF-8"` field describes only NativR's admitted text
representation and grants no encoding-conversion capability.

`shQuote()` does not cross a capability boundary. It transforms strings in evaluator memory and
never invokes `systemCommand`, reads a host shell setting, or assumes that a quoted string is safe
for a different parser than the selected documented mode. Executing that string remains subject to
the separate explicit, allow-listed command adapter.

Directory operations use the same closed capability set. Session, package, and runtime roots are
recognized structurally; `.` and `..` are normalized with an explicit no-root-escape check; and the
working directory is always one of those owned directories. Listing cannot discover host names,
package/runtime trees remain immutable, and recursive deletion is confined to the session tree.

`utils::data()` can enumerate only immutable resources already admitted to the session package
catalog. Package `.R` data scripts pass through Tree-sitter and the normalized evaluator under the
same call, step, allocation, and output budgets as all other R code. Delimited table readers and
writers use an owned bounded scanner over inline text or those same virtual paths/connections; they
do not call browser CSV libraries, resolve URLs, or acquire filesystem capabilities. Initially
closed connection handles are destroyed after a table operation, preventing leaked implicit state.

`utils::demo()` does not probe installed R libraries, execute package scripts, start servers, or
perform network access. Its current empty catalog does not yet discover or execute the validated
resources available through the separate browser-safe package layer.

`utils::example()` reads only the generated example manifest already admitted in a validated package
bundle. Rd parsing happens in the bounded Node build tool; the Worker parses the selected extracted
R source into the normalized AST and evaluates it under ordinary runtime limits. It cannot scan host
R libraries, open help databases, fetch documentation, or make skipped `\\dontrun`/`\\donttest` code
executable unless the caller explicitly opts in.

`utils::help()` reads only the separate deterministic help manifest generated from admitted
`man/*.Rd` files. Runtime rendering escapes package text, emits no script, and can request display
only through the existing bounded session-file browse journal. It cannot parse new Rd input, scan
host libraries, open GNU help databases, fetch documentation, or navigate a browser by itself.

Graphics use typed, device-independent records rather than exposing a DOM or Canvas object to R
code. Raster RGBA bytes share the evaluation output budget and are transferred out of the Worker;
legend labels remain inert strings rather than HTML, segment and legend payloads share the same
budget, and the runtime cannot read pixels back from the host renderer.

PNG output does not grant a Canvas, DOM, download, or host-file capability. The Worker rasterizes
only validated graphics records into a freshly allocated bounded RGBA buffer, emits fixed PNG chunk
types with independently computed checksums, compresses inert bytes, and writes only to a normalized
session path. Pixel count and encoded size are checked against runtime limits; raw `readBin()` can
read owned bytes but cannot resolve a host path or mutate immutable package resources.

`@nativr/package-tools` is a Node-only build tool and is not reachable from evaluated R. It bounds
repository responses, archive entries, path depth, file counts, per-file bytes, total bytes, and
dependency count; rejects links, special files, traversal paths, native code, and install hooks;
checks repository-provided source-package digests when present; and emits its own SHA-256 artifact
digest. Package archives are extracted only into a fresh temporary directory and removed after
inspection. Applications should retain the generated package set as a reviewed build artifact; the
browser runtime neither downloads nor unpacks source packages.

Compressed installed data is normalized under a 64 MiB per-file ceiling and the independent 192 MiB
aggregate package-resource ceiling. Both bounds apply before base64 artifact encoding, so a
compressed-data expansion cannot become unbounded; callers may select stricter positive limits.

Runtime bundle validation independently bounds executable R source and immutable resources. Resource
count is capped by the session vector limit and decoded resource bytes by the selected
`maxPackageResourceBytes` limit (192 MiB in the default profile), while DESCRIPTION, NAMESPACE, and
`R/*.R` remain under the parser-facing source-unit limit. The facade rejects invalid byte-limit
overrides before starting either execution mode. Validation occurs before Worker transfer and again
inside the runtime host. Large inert headers cannot disable the code budget, and large R programs
cannot borrow the resource allowance.

Static core-package text resources use the same immutable virtual paths. The facade supplies them at
initialization; the evaluator validates package names, paths, duplicate entries, counts, and
aggregate bytes before any R code can read them. The standard Iris resource is sourced from UCI,
transformed offline with pinned hashes, and ships with separate CC BY 4.0 attribution. It grants no
filesystem or evaluation-time network access. Loading a reviewed package's internal serialized data
uses that same package-resource ceiling for transport and serialized-input bytes, while ordinary
user serialization remains bounded by `maxOutputBytes`. Deserialized values still consume the
session's vector and allocation budgets.

Retained source-package `tools/**` files are immutable bundle bytes under a reserved hidden path.
Only the owning package's source-evaluation scope resolves relative paths there; public
`system.file()` lookup omits the path, writes are rejected with the ordinary immutable-package
boundary, and the scope is removed after success or failure. This is not access to the original
archive, a host build directory, or an install command.

Source-package tests are excluded by default. When a trusted build explicitly enables test
retention, `tests/**` files are admitted under the same path, count, and byte validation as other
immutable resources and remain inert until a test runner sources them. No test is auto-executed at
package load, and the browser runtime gains no host filesystem or process authority. Expensive test
suites require explicit finite runtime-limit overrides.

`browseURL()` grants no navigation capability. It records a bounded request only after explicit R
code calls it. External URLs are never resolved or fetched, and virtual-file requests contain a
fresh byte snapshot rather than a filesystem handle. Embedding hosts must allow-list schemes and
origins, render links with `noopener`/`noreferrer`, and normally require a user gesture. The
Playground permits user-clicked HTTP(S) targets, renders owned files in a script-disabled sandboxed
iframe, and renders other schemes as review-only; it never evaluates URL text as JavaScript or opens
a request automatically.

`system()`, `system2()`, and `pipe()` grant no process capability unless the application supplies
`systemCommand`. Constructing or closing an unused pipe performs no host call. The runtime validates
and copies a data-only request; Worker transport correlates one data-only result; and returned text
is charged to the normal output budget. No command is parsed, searched, or run by NativR. Hosts must
use an exact allow-list, avoid ambient credentials and inherited environment, bound stdout/stderr
and execution time, reject shell metacharacter composition unless deliberately supported, and treat
package-provided command text as untrusted input. Pipe writes expose exact package-selected stdin
text to that callback, so hosts must bound it and must never concatenate it into a shell command.
For `system2`, executable, command elements, argument fragments, environment entries and stream
paths remain separate data fields; this avoids accidental runtime concatenation but does not make
them trusted. A host must reject unknown executables, unsafe argument forms, environment names and
paths before choosing any OS-specific process API. The Playground handler is a fixed virtual fixture
policy and never touches an operating-system process.

`utils::aspell()` grants no additional authority: automatic selection uses only names admitted
through `executablePaths`, while an explicit `program=` identifier still must pass the same exact
host allow-list. One structured `system2`-shaped Ispell `-a` request crosses the existing callback.
File contents and custom-filter output are untrusted package-selected input. Hosts must bind an
approved identifier to an isolated checker, constrain options, and avoid passing control fragments
through a shell. Default sessions cannot discover or run a checker.

`readline()` and interactive `devAskNewPage(TRUE)` grant only a construction-time, line-oriented
callback when the application supplies `readline`. The Worker sends inert prompt text and accepts
one validated string result; R code never receives a DOM handle or arbitrary JavaScript function.
Hosts must treat package prompts as untrusted display text, avoid rendering them as HTML, bound or
cancel their UI, and return no secrets unless the calling R code is trusted. Newlines, NUL
characters, and results beyond the session output-byte budget are rejected. The default runtime
never opens a dialog or reads stdin.

`getLoadedDLLs()` does not enumerate the browser, Worker implementation, JavaScript module graph,
parser Wasm, or host process. Its `DLLInfoList` is sourced only from explicit `nativeModules`
metadata and is empty by default. Paths are application-chosen virtual identifiers; pointer fields
are `NULL`. `.Call()` resolves only those registered names and invokes only the construction-time
`nativeCall` callback. Arguments/results are validated data-only snapshots, not JavaScript source,
host pointers, dynamic-library handles, or ambient exports. Hosts must bind exact module/routine
allow-lists to audited Wasm instances and reject unexpected types. Ambient dynamic-library discovery
and generated-code execution remain prohibited.

`url()`, `utils::download.file()`, and `utils::available.packages()` are likewise inert unless the
application supplies `createR({ url })`. The callback receives only copied URL/method/header data
and must return a `Uint8Array`; the facade copies and charges the bytes to the session output limit
before the Worker can expose them to R. `download.file()` additionally preflights all destinations,
writes only under the session-owned temp tree, and replaces a file only after the complete response
has passed host and virtual-store limits. NativR does not call `fetch`, follow redirects, attach
cookies, consult ambient credentials, or choose trusted origins. Hosts must allow-list schemes and
origins, validate redirect targets, bound response time and size, and avoid forwarding secrets to
package-selected destinations. Repository indexes additionally pass through bounded UTF-8/gzip DCF
parsing and an evaluator-session-only cache; they are never treated as executable package code or
installed by the runtime. The Playground adapter serves embedded allow-listed fixtures and performs
no network request.

`socketConnection()` is inert unless the application supplies `createR({ socket })`. The callback
receives copied, data-only open/read/write/timeout/close requests keyed by opaque session and
connection IDs; read results and writes are bounded by `maxOutputBytes`, and lifecycle results must
be empty. NativR never opens a browser or operating-system socket, resolves DNS, selects TLS,
forwards cookies/credentials, or authorizes an endpoint. Hosts must exact-allow-list endpoint and
mode combinations, isolate sessions, bound time and buffered data, treat package bytes as untrusted,
and release all resources on `close-all`. Reset, Worker restart, and disposal request that cleanup;
the Playground adapter is an in-memory fixed fixture and performs no network request.

`unz()` grants neither network nor filesystem authority. It reads only bytes already admitted as an
immutable package resource or session-owned file, locates one exact member without path extraction,
and rejects encrypted, multi-disk, ZIP64, malformed, unsupported, over-count, over-size, or
CRC-mismatched archives. Central/local offsets and decompressed output are checked against evaluator
limits before the result enters the private connection store; member names are never interpreted as
paths, so traversal text cannot create or overwrite a file.

PNG and PDF output is encoded from the bounded NativR graphics journal into the session-owned
virtual file store. The encoders do not invoke native libraries, load fonts, read host files, fetch
resources, evaluate generated code, or expose DOM objects. Raster dimensions, journal growth,
compression work, and final bytes remain subject to evaluator limits; applications must still treat
package-selected filenames and rendered document content as untrusted data when exporting it.

`file.create()` grants no host-filesystem capability. It resolves relative and absolute virtual
identifiers through the owned-path normalizer and mutates only descendants of the session-temp root;
host, runtime, and package paths return bounded failures. Filename vectors are validated and file
count limits are checked before mutation, preventing invalid later arguments or resource overflow
from leaving a partially created batch.

`file.copy()` likewise grants no host-filesystem capability. Sources must already belong to an
admitted runtime/package bundle or the current session, and destinations must be descendants of the
session-temp root with existing parents. Exact bytes are copied into bounded owned storage; file
count, result length, recursive enumeration, allocation, and steps are checked. Package/runtime
roots remain immutable, open destinations fail closed, dot segments cannot escape an owned root, and
links, devices, mounts, ACLs, and ambient host paths do not exist in this model.

`find.package()` exposes only virtual paths for packages already registered in the session. Its
library filter is matched against the evaluator's admitted library identifiers; it never probes the
host filesystem, environment, registry, user profile, or an installed GNU R tree. Returned roots
remain immutable, resource enumeration stays allocation/step bounded, and package-controlled names
cannot escape their encoded virtual-library child.

`stats::ts.plot()` grants no DOM, Canvas, device, or package-specific callback capability. It aligns
finite evaluator-owned observations under the normal vector/allocation limits and emits only the
existing bounded, data-only graphics events. Worker hosts receive the same events as any other plot;
labels and package-supplied style strings remain untrusted display content, never HTML or executable
code. Large union ranges fail before a page or partial series is emitted.

Dependencies are locked, build scripts are explicitly approved in `pnpm-workspace.yaml`, browser
bundles are audited for Node built-ins/dynamic code, and CI includes CodeQL and Dependabot.

Constructed calls may retain a closure as an owned constant, but the evaluator invokes that value
only through normal R callable dispatch. It does not stringify the closure, compile JavaScript, use
`eval`/`new Function`, or expose host stack frames. `sys.calls()` and `sys.frames()` reveal only
normalized R calls and session-owned environments. Environment finalizers are registered only for
owned R environments and owned R closures. `gc()` computes reachability from evaluator roots and
runs newly unreachable callbacks under the ordinary step, recursion, allocation, output, and host-
capability policies; it does not expose JavaScript garbage collectors, weak references, host
objects, or arbitrary callbacks. Session-exit finalizers run before reset/dispose tears down the
runtime and parser. Callback failures are reported to the bounded R error stream and do not prevent
later registered finalizers from running.

`sys.nframe()` reports only the evaluator-owned closure-frame count. `topenv()` follows only owned
environment parent links, and `.GlobalEnv` is an owned locked binding refreshed on reset. None of
these surfaces reveals JavaScript/browser stacks, host globals, DOM objects, or ambient process
state.

Retained package tests remain inert immutable resources. The generic evidence runner evaluates only
their normalized R expressions under ordinary step, allocation, vector, output, and recursion
limits. A script-installed `options(error=)` value is invoked as an R closure after a top-level
failure; it grants no host callback, code generation, filesystem, process, or network authority.
Large corpus cases use explicit finite test-only overrides rather than weakening default browser
limits.

Files below `nativr://runtime` are explicit immutable resources composed into the browser bundle.
Profile 0.313 admits only a concise NativR Apache-2.0 `COPYING` notice for the public `R.home()`
contract. Reads use the same bounded virtual connection and allocation accounting as package
resources; writes, traversal, ambient host paths, network lookup, and GNU R installation discovery
remain unavailable.

Profile 0.314's `compiler::compile` seam does not add a code-generation capability. It retains the
normalized AST as the executable representation and evaluates it through the existing bounded
interpreter. No bytecode loader, `eval`-like JavaScript primitive, `new Function`, native library,
network access, or host compiler is introduced. External package archives and GNU R oracle runs
remain development-time inputs outside the browser bundle.

Profile 0.315's browser `parallel` adapter grants no process, thread, socket, command, filesystem,
remote-host, or network authority. Cluster handles are data-only classed R lists, and all work runs
sequentially through the existing evaluator with its normal step, allocation, recursion, vector, and
output limits. Genuine Worker-backed concurrency, if added later, remains a separately reviewed
capability layer rather than an implicit property of these compatibility shims.

Profile 0.316 does not evaluate arbitrary NAMESPACE conditions. The packager recognizes only a small
platform-predicate grammar and rejects filesystem, environment-variable, network, command, or
general R expressions. Progress handles contain runtime-owned R state only, and the added parallel
aliases remain sequential; neither surface acquires a host stream, process, socket, thread, or
network capability.

Profile 0.323 distinguishes inert package assets from executable capabilities. Java source and JAR
files may be retained under the immutable package-resource root, but neither the Node packager nor
the browser runtime compiles, loads, reflects over, or executes them. There is no classpath, JVM
handle, host callback, or implicit network/process authority. Package behavior that requires those
assets remains unavailable and must not be inferred from successful packaging.

Profile 0.343 keeps xz and bzip2 processing in the Node-only package build pipeline. Compressed
input is bounded before and during normalization, and the emitted browser artifact is validated
again against package-resource and decoded-byte ceilings. The production Worker gains no compressor,
filesystem, process, network, or host callback. LazyData promises reference immutable package
resources and execute only through the existing parser, serialization, and evaluator limits.

Profile 0.352 embeds a minimal LAPACK 3.12.1 `DSYEVR` WebAssembly closure for symmetric
eigendecomposition. The reproducible build discovers only the required routine graph and validates
the final module's import table. Production permits exactly `env.emscripten_resize_heap`; it exposes
no WASI, filesystem, network, process, clock, randomness, DOM, host compiler, or dynamic loader. The
module is compiled once and instantiated per runtime, while matrix copying and evaluator allocation
accounting remain explicit. This audited internal module does not grant R packages a native-code ABI
or weaken the later Phase 3 security gate.

## Profile 0.409 serialized ASCII boundary

Installed version-3 package data may declare standard ASCII native-encoding aliases. The runtime
handles those labels with an internal seven-bit decoder, rejects any byte above `0x7f`, and applies
the existing serialization and package-resource limits before exposing values. It does not query a
host locale, invoke a platform codec, load an encoding table, or add filesystem or network
authority. Other native code pages remain an explicit deterministic failure.

## Profile 0.410 in-memory semantic boundary

One-dimensional subset/sort metadata handling and `charmatch()` operate entirely on owned runtime
values under existing allocation and checkpoint limits. Table argument-label reflection reads only
the normalized call AST. This profile adds no filesystem, network, locale, dynamic-code-generation,
native-code, or host-service authority, and the dynamicTreeCut package result does not introduce a
package identity branch.

## Profile 0.472 browser-owned PostScript device

PostScript output is generated from NativR's bounded, typed graphics journal. The encoder contains
no JavaScript generation, DOM access, network access, Node.js built-ins, subprocess calls, or host
filesystem access. DSC title text and PostScript strings are escaped or reduced to the admitted
single-byte subset, raster work checks runtime checkpoints, and the final byte stream is limited by
`maxOutputBytes` before it enters the virtual file store.

The device does not treat a PostScript `command` argument as authority. `print.it = TRUE` fails
closed, and package examples that request a viewer remain outside the default browser-admissible
contract unless the embedding application independently supplies an explicit system-command host
adapter. PostScript's missing alpha channel is also explicit: unsupported semi-transparent vector
output is rejected rather than silently rendered with misleading opacity.

## Profile 0.473 native text encoding boundary

`readLines(encoding = "native")` is an internal alias for the already declared browser-native UTF-8
codec. It does not inspect the operating-system locale, use a host codec, read environment settings,
load encoding tables, or acquire filesystem/network authority. Unsupported encodings continue to
fail before data leaves the evaluator-owned virtual file and connection layer.

## Profile 0.474 assertion evaluation boundary

`stopifnot` expression blocks are evaluated only through the normalized AST evaluator in an existing
caller environment or a newly owned child environment. They do not parse generated source, invoke
JavaScript evaluation, access the DOM, or acquire filesystem, network, process, or package-specific
authority. Runtime checkpoints apply between expressions and ordinary evaluator limits remain
active.

## Profile 0.475 error-assertion boundary

`tools::assertError` catches only ordinary evaluator conditions through the existing in-memory
condition machinery. It cannot catch resource-limit termination, grant host access, execute
generated code, or alter filesystem, network, process, DOM, locale, or package authority. Verbose
output uses the bounded message journal.

## Profile 0.476 version-metadata boundary

Version metadata conversion operates only on evaluator-owned list and atomic values. It adds no
parser, generated-code, host locale, filesystem, network, process, DOM, or package-specific path.
The joined value is accepted only by the bounded strict system-version parser; unrelated list shapes
remain rejected.

## Profile 0.477 compiler-report boundary

`R_compiled_by()` returns fixed browser-owned metadata. It performs no host probing, environment
read, subprocess execution, network request, filesystem access, generated-code evaluation, or
package-specific dispatch, and its base binding is locked.

## Profiles 0.478–0.480 runtime metadata boundary

External-software, LAPACK, and regular-expression capability functions return fixed, audited
browser-owned metadata. They do not probe host libraries, inspect the operating system, access the
network or filesystem, spawn processes, parse generated source, or grant capabilities. All bindings
are locked, and unavailable or unversioned external components are reported as empty rather than
invented.
