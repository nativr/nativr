# @nativr/parser

## 0.1.0

### Minor Changes

- f21bd60: Add GNU-compatible call and expression reflection, including language extraction,
  zero-argument control-flow entries, character-literal call-head canonicalization, missing-formal
  sentinels, first-class syntax bindings, `callCC()`, `bquote()` formals, and symbol output through
  `cat()`.

### Patch Changes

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

- f21bd60: Add usage-ranked `methods::representation` for legacy S4 parent and slot declarations,
  including duplicate/type validation, namespace access, and the measured data.table
  class-definition path. Decode backtick-delimited named call arguments in the normalized AST.
