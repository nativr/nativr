# RFC 0009 — Bootstrapping the standard library in R

**Accepted on 13 December 2026 as the project’s design direction.**

## Goal

Users should be able to open an existing R project, install its dependencies, and run its scripts,
examples and tests unchanged. Aim for that experience across the R ecosystem. Report current support
against the versioned [compatibility contract](../compatibility-contract.md), including the exact
browser capabilities a workload needs.

NativR already interprets R and loads selected pure-R packages. The next architectural step is to
use that interpreter to implement more of NativR's own standard library in R. Every improvement to
argument matching, dispatch or evaluation should benefit library code and user code alike. This can
start with the existing interpreter. A compiler is optional.

## Where behavior belongs

| Layer                      | Responsibility                                                                                                                     |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Parser and evaluator       | Tree-sitter R, normalized AST, values, environments, promises, evaluation order, dispatch, conditions and resource accounting      |
| TypeScript primitives      | Operations that require evaluator state, primitive call semantics, representation access or an explicit host capability            |
| R standard library         | Independently authored closures, generic methods and higher-level algorithms composed from supported operations                    |
| Wasm                       | Reviewed numerical kernels and portable compiled routines with bounded inputs, explicit memory ownership and tested error handling |
| Package tools and host     | Resolve and verify dependencies, prepare artifacts, store them and grant explicit capabilities                                     |
| User programs and packages | Execute original R source through the same language implementation as the standard library                                         |

Start with an R implementation when ordinary R can express the public contract. Keep a primitive
when its identity, argument forcing, call stack or dispatch behavior requires runtime support. For a
performance exception, measure the workload, isolate the expensive operation and retain behavioral
tests against the R path. Preserve working implementations during incremental migration.

Follow the [clean-room policy](../clean-room.md). Write library code independently from public
contracts and black-box observations. Treat third-party packages as separate licensed execution
inputs. Keep provenance for shipped code, data and compiled assets.

## Boot sequence

1. The public facade validates assets, limits, capabilities and package inputs. The shared runtime
   host creates fresh session state and installs the primitives needed for bootstrap.
2. The composition root supplies versioned, integrity-checked R sources as data. Parse them through
   the normal parser and evaluate definitions in their owning namespaces. Preserve the existing
   [dependency graph](../architecture.md). The evaluator receives syntax and runtime values through
   its existing interfaces.
3. Declare initialization dependencies explicitly. Detect missing dependencies and cycles before
   publishing bindings. Mutually recursive closures can resolve each other at call time. Keep
   top-level initialization deterministic, bounded and independent of user packages and host I/O.
4. Publish namespaces only after successful initialization. On failure, discard staged state and
   report the failing module and cause. Reset must restore a clean session. Share only immutable
   inputs across sessions. Closures, environments, promises and registries belong to one session.
5. Run package loading, attachment and user evaluation through ordinary R semantics. Use the same
   initialization logic in Worker and inline modes. Apply cancellation and resource limits during
   startup as well as execution.

## Installation and native extensions

Keep installation separate from evaluation. Today the [package tools](../pure-r-packages.md) prepare
integrity-locked bundles ahead of time. A future interactive installer should use an explicit host
capability to resolve the full dependency closure, verify versions and digests, and stage artifacts.
Activate a complete set atomically. A failed or cancelled update should leave the previous set
usable. A pinned project should reopen offline with the same inputs.

For compiled dependencies, inventory required routines and external services. Prefer a reusable,
versioned interface to reviewed portable Wasm or an explicitly granted host adapter. Validate types,
sizes, ownership and failure behavior at the boundary. Keep arbitrary install scripts, native
binaries and ambient host access outside the evaluator. When a requirement is unavailable, identify
the package, dependency path, failed stage and missing capability.

## How to choose the next improvement

1. Run unchanged development and regression workloads against pinned inputs. Record the first
   reproducible blocker per workload and reduce it to an independently written example.
2. Group failures by shared cause. Prioritize correctness, isolation and data integrity first. Then
   weigh the number of distinct affected workloads, dependency reach, severity and effort. Keep rare
   language edge cases in the domain backlog.
3. Fix the lowest shared layer that owns the behavior. For example, if several packages force an
   unused default argument, test promise forcing in the evaluator and rerun each original caller.
4. Verify the reduced case, neighboring counterexamples and unchanged workloads. Record the next
   blocker even when the package stays at the same tier. Count a package improvement only when the
   workload demonstrates it.

Use [Oracle v2](0002-recursive-oracle-v2.md) for observable behavior and causal controls. Track
unchanged workload outcomes, P0–P7 transitions, remaining blockers, startup time, bundle size and
memory. Keep [corpus partitions](0003-pure-r-package-corpus.md) separate. Reserve sealed holdouts
for separately authorized evaluation. Apply the existing [completion rules](../completion.md) and
[package stage requirements](0008-package-check-stage-specifications.md).

## First pilot and acceptance

Choose one small closure family used by a pinned workload. Record its current behavior and cost.
Implement the family in independent R source, with a minimal list of required primitives. Load it in
the owning namespace and exercise it through ordinary calls, qualified lookup and a package import.
Use the pilot to determine which bootstrap services the next family can reuse.

Before switching the default, verify formals, lazy defaults, lexical scope, visibility, dispatch,
attributes, conditions and call attribution. Exercise initialization failure, interruption, reset
and isolation across two sessions. Compare fresh Worker and inline runs, rerun the affected
packages, and measure startup, memory and shipped bytes against existing budgets. Retire the
superseded implementation once callers and evidence agree. Record any remaining gaps in the
contract, manifest and handoff.
