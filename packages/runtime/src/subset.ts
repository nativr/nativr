import type { AstNode } from "@nativr/ast";

import { REvaluationError, RTypeMismatchError, RUnsupportedFeatureError } from "./errors.js";
import {
  replaceFrame,
  runFrameProgramNow,
  subsetFrame,
  subsetFrameColumns,
} from "./data-frame-subset.js";
import { deparseAst, languageEntries } from "./language.js";
import { replaceExpressionSubset } from "./expression-subset.js";
import {
  displayValueWithoutAttributes,
  embeddedValueAst,
  expressionFromParts,
  languageParts,
} from "./language-subset.js";
import { atomicText } from "./number-text.js";
import {
  characterBytesAt,
  characterBytesFromValue,
  characterEncodingAt,
  characterVector,
  complexVector,
  doubleVector,
  expressionValue,
  factorLabelAt,
  factorLevels,
  factorValue,
  factorLevelVector,
  integerVector,
  isAtomic,
  isDataFrame,
  isFactor,
  isMissing,
  isVector,
  listValue,
  logicalVector,
  R_NULL,
  rawVector,
  registerVectorStorageCapacity,
  vectorClasses,
  vectorDimensions,
  vectorNames,
  vectorStorageCapacity,
  withAttribute,
  withDimensions,
  withNames,
} from "./values.js";
import type {
  OperatorContext,
  RCharacterEncoding,
  RCharacterVector,
  RComplexVector,
  RDoubleVector,
  RExpression,
  RIntegerVector,
  RList,
  RLogicalVector,
  RNull,
  RPairlist,
  RRawVector,
  RValue,
  RVector,
} from "./values.js";

type AtomicVector =
  RLogicalVector | RIntegerVector | RDoubleVector | RComplexVector | RRawVector | RCharacterVector;
type ListLike = RList | RPairlist;
type IndexableValue = RVector | RPairlist;
/** An expression value turns an atomic vector into an expression. */
type ReplacedValue = IndexableValue | RExpression;
type SubsetReplacement = RVector | RExpression | RNull;
export type SelectedIndex = number | undefined;

const MISSING_REPLACEMENT_SUBSCRIPT = "NAs are not allowed in subscripted assignments";
interface ArrayDimensionNames {
  readonly axes: readonly (readonly string[] | undefined)[];
  readonly value: RList;
}
interface ReplacementSelection {
  readonly positions: readonly SelectedIndex[];
  readonly resultLength: number;
  readonly missingNames?: readonly number[];
  readonly names?: readonly string[];
}

/** Apply one-dimensional `[` semantics for the documented index subset. */
export function subsetVector(
  target: IndexableValue,
  index: RValue | undefined,
  context: OperatorContext,
): RVector {
  // A single subscript on a data frame selects columns, leaving its row index intact.
  if (target.type === "list" && Boolean(isDataFrame(target)))
    return subsetFrameColumns(target, index, context);
  // A wholly missing linear subscript is an identity selection for an array.
  if (index === undefined && target.type !== "pairlist" && vectorDimensions(target) !== undefined) {
    return target;
  }
  const selected = resolveSubsetIndices(target, index);
  context.allocate(selected.length);
  vectorNames(target); // Validate the names attribute before retaining its mask and encoding.
  const sourceNames = target.attributes.get("names");
  const outputNames =
    sourceNames?.type === "character"
      ? subsetAtomic(sourceNames, selected, undefined, context)
      : undefined;
  let output: RVector;
  if (target.type === "list" || target.type === "pairlist") {
    const values = selected.map((position) =>
      position === undefined ? R_NULL : (target.values[position] ?? R_NULL),
    );
    for (let index_ = 0; index_ < values.length; index_ += 1) context.checkpoint();
    output = listValue(values);
  } else {
    output = subsetAtomic(target, selected, undefined, context);
  }
  if (outputNames !== undefined) output = withAttribute(output, "names", outputNames);
  return target.type === "pairlist" ? output : preserveSubsetAttributes(target, output);
}

/**
 * Classes that keep themselves through `[`. GNU R gives them methods, except for a factor, whose
 * class the default keeps. The default drops any other class.
 */
const SUBSET_CLASSES: ReadonlySet<string> = new Set([
  "AsIs",
  "DLLInfoList",
  "Date",
  "Dlist",
  "POSIXct",
  "POSIXlt",
  "acf",
  "bibentry",
  "check_details_changes",
  "data.frame",
  "difftime",
  "factor",
  "formula",
  "getAnywhere",
  "hexmode",
  "listof",
  "news_db",
  "noquote",
  "numeric_version",
  "octmode",
  "person",
  "raster",
  "roman",
  "simple.list",
  "table",
  "terms",
  "ts",
  "tskernel",
  "warnings",
]);

function preserveSubsetAttributes<T extends RVector>(source: RVector, output: T): T {
  const classes = source.attributes.get("class");
  if (
    classes?.type !== "character" ||
    (source.s4 !== true && !classes.values.some((name) => SUBSET_CLASSES.has(name))) ||
    // Elements taken out of an array's shape are no longer a table.
    (classes.values.includes("table") && source.attributes.has("dim"))
  )
    return output;
  const attributes = new Map(output.attributes);
  const levels = source.attributes.get("levels");
  if (levels !== undefined && isFactor(source)) attributes.set("levels", levels);
  attributes.set("class", classes);
  return { ...output, attributes };
}

/** Apply two-dimensional matrix or data-frame `[` semantics. */
export function subsetTwoDimensions(
  target: IndexableValue,
  rowIndex: RValue | undefined,
  columnIndex: RValue | undefined,
  drop: false,
  context: OperatorContext,
): RVector;
export function subsetTwoDimensions(
  target: Exclude<IndexableValue, RList>,
  rowIndex: RValue | undefined,
  columnIndex: RValue | undefined,
  drop: boolean,
  context: OperatorContext,
): RVector;
export function subsetTwoDimensions(
  target: IndexableValue,
  rowIndex: RValue | undefined,
  columnIndex: RValue | undefined,
  drop: boolean,
  context: OperatorContext,
): RVector | RExpression;
export function subsetTwoDimensions(
  target: IndexableValue,
  rowIndex: RValue | undefined,
  columnIndex: RValue | undefined,
  drop: boolean,
  context: OperatorContext,
): RVector | RExpression {
  return subsetDimensions(target, [rowIndex, columnIndex], drop, context);
}

/** Apply rectangular array or data-frame `[` semantics in column-major order. */
export function subsetDimensions(
  target: IndexableValue,
  indices: readonly (RValue | undefined)[],
  drop: false,
  context: OperatorContext,
): RVector;
export function subsetDimensions(
  target: Exclude<IndexableValue, RList>,
  indices: readonly (RValue | undefined)[],
  drop: boolean,
  context: OperatorContext,
): RVector;
export function subsetDimensions(
  target: IndexableValue,
  indices: readonly (RValue | undefined)[],
  drop: boolean,
  context: OperatorContext,
): RVector | RExpression;
export function subsetDimensions(
  target: IndexableValue,
  indices: readonly (RValue | undefined)[],
  drop: boolean,
  context: OperatorContext,
): RVector | RExpression {
  if (target.type === "list" && Boolean(isDataFrame(target)))
    return runFrameProgramNow(
      subsetFrame(target, indices, drop, false, context),
      context,
    ) as RVector;
  const output = subsetArray(target, indices, drop, context);
  // GNU R's method for a table keeps the class while the result still has dimensions.
  const classes = target.attributes.get("class");
  return classes?.type === "character" &&
    classes.values.includes("table") &&
    output.attributes.has("dim")
    ? withAttribute(output, "class", classes)
    : output;
}

function subsetArray(
  target: Exclude<IndexableValue, RExpression>,
  indices: readonly (RValue | undefined)[],
  drop: boolean,
  context: OperatorContext,
): RVector {
  const listLike = target.type === "list" || target.type === "pairlist";
  const dimensions = vectorDimensions(target);
  if (dimensions === undefined || dimensions.length !== indices.length) {
    throw new RTypeMismatchError("NRT3310", "incorrect number of dimensions");
  }
  const dimNames = arrayDimensionNames(target, dimensions);
  const selectedAxes = dimensions.map((length, axis) =>
    resolveArrayAxisIndices(
      length,
      indices[axis],
      dimNames?.axes[axis],
      context,
      dimNames?.value.values[axis],
    ),
  );
  const selectedNames = selectedAxes.map((selected, axis) =>
    selectedAxisNames(selected, dimNames?.value.values[axis], context),
  );
  const positions = arrayPositions(selectedAxes, dimensions);
  context.allocate(positions.length);
  let output: RVector = listLike
    ? listValue(
        positions.map((position) =>
          position === undefined ? R_NULL : (target.values[position] ?? R_NULL),
        ),
      )
    : subsetAtomic(target, positions, undefined, context);
  if (listLike) {
    for (let index = 0; index < positions.length; index += 1) context.checkpoint();
  }
  const retainedAxes = selectedAxes.flatMap((selected, axis) =>
    !drop || selected.length !== 1 ? [axis] : [],
  );
  if (dimensions.length === 1) {
    if (drop && selectedAxes[0]?.length === 0) {
      return dimNames?.value.values[0]?.type === "character"
        ? withAttribute(output, "names", characterVector([]))
        : output;
    }
    const names = selectedNames[0];
    if (retainedAxes.length === 0) {
      return names === undefined ? output : withAttribute(output, "names", names);
    }
    output = withDimensions(output, [selectedAxes[0]?.length ?? 0]);
    if (dimNames !== undefined) {
      output = withAttribute(
        output,
        "dimnames",
        selectedDimensionNames(dimNames.value, [names ?? R_NULL], [0], context),
      );
    }
    return output;
  }
  if (retainedAxes.length === 0) return output;
  if (retainedAxes.length === 1) {
    const names = selectedNames[retainedAxes[0] ?? 0];
    return names === undefined ? output : withAttribute(output, "names", names);
  }
  output = withDimensions(
    output,
    retainedAxes.map((axis) => selectedAxes[axis]?.length ?? 0),
  );
  const retainedNames = retainedAxes.map((axis) => selectedNames[axis]);
  if (dimNames !== undefined) {
    output = withAttribute(
      output,
      "dimnames",
      selectedDimensionNames(
        dimNames.value,
        retainedNames.map((names) => names ?? R_NULL),
        retainedAxes,
        context,
      ),
    );
  }
  return output;
}

/** Whether a subscript is a matrix with one column per target dimension. */
export function isCoordinateMatrixSubscript(
  target: RValue,
  index: RValue | undefined,
): index is RValue {
  if (
    index === undefined ||
    (target.type !== "pairlist" && !isVector(target)) ||
    (index.type !== "integer" && index.type !== "double" && index.type !== "character")
  ) {
    return false;
  }
  const targetDimensions = vectorDimensions(target);
  const indexDimensions = vectorDimensions(index);
  return (
    targetDimensions !== undefined &&
    indexDimensions?.length === 2 &&
    indexDimensions[1] === targetDimensions.length
  );
}

/** Apply GNU R's row-wise coordinate-matrix array subscript semantics. */
export function subsetCoordinateMatrix(
  target: IndexableValue,
  index: RValue,
  context: OperatorContext,
): RVector {
  const positions = coordinateMatrixSelection(target, index, context);
  context.allocate(positions.length);
  if (target.type === "list" || target.type === "pairlist") {
    const values = positions.map((position) =>
      position === undefined ? R_NULL : (target.values[position] ?? R_NULL),
    );
    for (let offset = 0; offset < values.length; offset += 1) context.checkpoint();
    return listValue(values);
  }
  return subsetAtomic(target, positions, undefined, context);
}

/** Replace a two-dimensional matrix or data-frame selection. */
export function replaceTwoDimensions(
  target: RVector,
  rowIndex: RValue | undefined,
  columnIndex: RValue | undefined,
  replacement: RValue,
  context: OperatorContext,
): ReplacedValue {
  return replaceDimensions(target, [rowIndex, columnIndex], replacement, context);
}

// A rectangular [[ selects a single cell per axis. Resolving it as [ would recycle
// logical indices, allow ranges and lose the distinction between a list and its contents.
function arrayCell(
  target: IndexableValue,
  indices: readonly (RValue | undefined)[],
  replacement: boolean,
  context: OperatorContext,
): number {
  const dimensions = vectorDimensions(target);
  if (!dimensions && replacement)
    throw new REvaluationError("NRE2202", "[[ ]] improper number of subscripts");
  if (!dimensions || dimensions.length !== indices.length)
    throw new RTypeMismatchError(
      "NRT3311",
      replacement ? "[[ ]] improper number of subscripts" : "incorrect number of subscripts",
    );
  const names = arrayDimensionNames(target, dimensions);
  if (replacement && target.type === "pairlist" && !names)
    throw new REvaluationError(
      "NRE2204",
      "VECTOR_ELT() can only be applied to a 'list', not a 'NULL'",
    );
  let offset = 0,
    stride = 1;
  for (const [axis, size] of dimensions.entries()) {
    context.checkpoint();
    const index = indices[axis];
    if (index === undefined) throw new REvaluationError("NRE2204", "missing subscript");
    if (index.type === "null" || ("length" in index && index.length === 0))
      throw new REvaluationError("NRE2204", "attempt to select less than one element in get1index");
    if ("length" in index && index.length > 1)
      throw new REvaluationError("NRE2204", "attempt to select more than one element in get1index");
    let cell: number | undefined;
    if (index.type === "character") {
      cell = resolveCharacterSubset(index, names?.axes[axis], names?.value.values[axis])[0];
    } else if (index.type === "integer" || index.type === "logical" || index.type === "double") {
      if (!isMissing(index, 0)) {
        const n = Math.trunc(index.values[0] ?? 0);
        if (n === 0 || n < 0) {
          if (replacement && size === 2 && (n === -1 || n === -2)) cell = 2 + n;
          else
            throw new REvaluationError(
              "NRE2205",
              index.type !== "double"
                ? "attempt to select less than one element in integerOneIndex"
                : n === 0
                  ? "attempt to select less than one element in get1index <real>"
                  : "invalid negative subscript in get1index <real>",
            );
        } else cell = n - 1;
      }
    } else throw new RTypeMismatchError("NRT3303", `invalid subscript type '${index.type}'`);
    if (cell === undefined || !Number.isFinite(cell) || cell >= size)
      throw new REvaluationError(
        "NRE2202",
        replacement ? "[[ ]] subscript out of bounds" : "subscript out of bounds",
      );
    offset += stride * cell;
    stride *= size;
  }
  return offset;
}

export function extractArrayCell(
  target: IndexableValue,
  indices: readonly (RValue | undefined)[],
  context: OperatorContext,
): RValue {
  return extractVectorElement(
    target,
    integerVector([arrayCell(target, indices, false, context) + 1]),
    context,
  );
}

/** Replace a rectangular array or data-frame selection in column-major order. */
export function replaceDimensions(
  target: IndexableValue,
  indices: readonly (RValue | undefined)[],
  replacement: RValue,
  context: OperatorContext,
  elementReplacement = false,
): ReplacedValue {
  if (target.type === "list" && Boolean(isDataFrame(target)))
    return runFrameProgramNow(
      replaceFrame(target, indices, replacement, elementReplacement, context),
      context,
    );
  if (isFactorVector(target))
    return replaceFactor(target, replacement, context, (codes, value) =>
      replaceDimensions(codes, indices, value, context, elementReplacement),
    );
  if (!elementReplacement && target.type !== "pairlist" && leavesEmptyTarget(target, replacement))
    return target;
  if (elementReplacement && indices.length > 1) {
    if (isAtomic(target)) assertSingleReplacement(replacement);
    const position = arrayCell(target, indices, true, context);
    if (target.type === "list" || target.type === "pairlist") {
      if (target.type === "list" && replacement.type === "null")
        throw new REvaluationError(
          "NRE2204",
          "incompatible types (from list to NULL) in [[ assignment",
        );
      context.allocate(target.length);
      const values = target.values.slice();
      values[position] = replacement;
      return { ...target, values: Object.freeze(values) };
    }
    return replaceVectorElement(target, integerVector([position + 1]), replacement, context);
  }
  const dimensions = target.type === "pairlist" ? undefined : vectorDimensions(target);
  if (dimensions?.length === 1 && indices.length === 1) {
    if (!elementReplacement) return replaceVectorSubset(target, indices[0], replacement, context);
    if (indices[0] === undefined) throw new REvaluationError("NRE2204", "missing subscript");
    return replaceVectorElement(target, indices[0], replacement, context);
  }
  if (dimensions === undefined || dimensions.length !== indices.length) {
    throw new RTypeMismatchError(
      "NRT3311",
      indices.length === 2
        ? "incorrect number of subscripts on matrix"
        : "incorrect number of subscripts",
    );
  }
  const dimNames = arrayDimensionNames(target, dimensions);
  const selectedAxes = dimensions.map((length, axis) =>
    resolveArrayAxisIndices(
      length,
      indices[axis],
      dimNames?.axes[axis],
      context,
      dimNames?.value.values[axis],
    ),
  );
  const positions = arrayPositions(selectedAxes, dimensions);
  assertRectangularReplacement(target, positions, replacement, dimensions.length);
  return replaceVectorSubset(target, integerPositions(positions), replacement, context);
}

/**
 * A rectangular selection must be filled exactly, unlike vector `[<-`, which only warns. Values
 * that are not vectors, NULL included, supply no items: they fail unless nothing is selected.
 */
function assertRectangularReplacement(
  target: IndexableValue,
  positions: readonly SelectedIndex[],
  replacement: RValue,
  rank: number,
): void {
  if (positions.length === 0) return;
  const vector = isVector(replacement) || replacement.type === "expression";
  const supplied = vector ? replacement.length : 0;
  if (vector && supplied === 0)
    throw new REvaluationError("NRE2213", "replacement has length zero");
  const partial = supplied === 0 || positions.length % supplied !== 0;
  // GNU R reports a missing subscript first for a matrix and last for a higher-rank array.
  if (supplied !== 1 && positions.includes(undefined) && !(partial && rank > 2))
    throw new REvaluationError("NRE2212", MISSING_REPLACEMENT_SUBSCRIPT);
  if (partial)
    throw new REvaluationError(
      "NRE2213",
      "number of items to replace is not a multiple of replacement length",
    );
  if (replacement.type === "expression" && isAtomic(target))
    throw new RTypeMismatchError(
      "NRT3129",
      `incompatible types (from expression to expression) in ${rank === 2 ? "matrix" : "array"} subset assignment`,
    );
}

/** One-based subscripts for resolved zero-based positions, keeping missing ones as NA. */
export function integerPositions(positions: readonly SelectedIndex[]): RIntegerVector {
  return integerVector(
    positions.map((position) => (position ?? 0) + 1),
    compactMask(Uint8Array.from(positions, (position) => (position === undefined ? 1 : 0))),
  );
}

/** Replace elements selected by a row-wise coordinate matrix. */
export function replaceCoordinateMatrix(
  target: RVector,
  index: RValue,
  replacement: RValue,
  context: OperatorContext,
): ReplacedValue {
  if (leavesEmptyTarget(target, replacement)) return target;
  return replaceVectorSubset(
    target,
    integerPositions(coordinateMatrixSelection(target, index, context)),
    replacement,
    context,
  );
}

/** Apply one-dimensional `[[` semantics and drop the selected element name. */
export function extractVectorElement(
  target: IndexableValue,
  index: RValue,
  context: OperatorContext,
  exact: boolean | null = true,
): RValue {
  if (
    (target.type === "list" || target.type === "pairlist") &&
    (index.type === "integer" || index.type === "double" || index.type === "character") &&
    index.length > 1
  ) {
    let current: RValue = target;
    for (let offset = 0; offset < index.length; offset += 1) {
      const subscript = scalarSubscript(index, offset);
      const last = offset === index.length - 1;
      if (current.type === "language") {
        current = extractVectorElement(languageEntries(current), subscript, context, exact);
        continue;
      }
      if (current.type !== "list" && current.type !== "pairlist" && !(last && isAtomic(current))) {
        if (current.type === "null") {
          throw new RTypeMismatchError(
            "NRT3312",
            last ? "subscript out of bounds" : `no such index at level ${offset + 1}\n`,
          );
        }
        // GNU R ends these two messages with a line break.
        throw new RTypeMismatchError(
          "NRT3312",
          `recursive indexing failed at level ${offset + 1}\n`,
        );
      }
      if (!last && (current.type === "list" || current.type === "pairlist")) {
        const position = resolveExactIndex(current, subscript, exact, context);
        if (position === undefined || position >= current.length) {
          throw new REvaluationError("NRE2202", `no such index at level ${offset + 1}\n`);
        }
      }
      current = extractVectorElement(current, subscript, context, exact);
    }
    return current;
  }
  const position = resolveExactIndex(target, index, exact, context);
  if (position === undefined || position >= target.length) {
    if (
      (target.type === "list" || target.type === "pairlist") &&
      (index.type === "character" || position === undefined)
    ) {
      return R_NULL;
    }
    throw new REvaluationError("NRE2202", "subscript out of bounds");
  }
  context.checkpoint();
  if (target.type === "list" || target.type === "pairlist") {
    return target.values[position] ?? R_NULL;
  }
  context.allocate(1);
  return subsetAtomic(target, [position], undefined, context);
}

function scalarSubscript(
  index: RIntegerVector | RDoubleVector | RCharacterVector,
  position: number,
): RIntegerVector | RDoubleVector | RCharacterVector {
  if (isMissing(index, position)) {
    throw new REvaluationError("NRE2203", "[[ does not accept a missing subscript.");
  }
  switch (index.type) {
    case "integer":
      return integerVector([index.values[position] ?? 0]);
    case "double":
      return doubleVector([index.values[position] ?? 0]);
    case "character":
      return characterVector(
        [index.values[position] ?? ""],
        undefined,
        [characterEncodingAt(index, position)],
        [characterBytesAt(index, position)],
      );
  }
}

/** Resolve `$` extraction with GNU R's default unique partial-name matching. */
export function extractListMember(target: RValue, name: string, context: OperatorContext): RValue {
  if (target.type !== "list" && target.type !== "pairlist") {
    throw new RTypeMismatchError(
      "NRT3304",
      isAtomic(target) ? "$ operator is invalid for atomic vectors" : notSubsettableMessage(target),
    );
  }
  const names = namesForMatching(target, "NA");
  if (names === undefined || name === "") return R_NULL;
  const exact = names.indexOf(name);
  const partial = exact >= 0 ? exact : uniquePartialNameIndex(names, name);
  if (partial === undefined) return R_NULL;
  context.checkpoint();
  return target.values[partial] ?? R_NULL;
}

/** Replace a one-dimensional `[` selection without mutating the source vector. */
export function replaceVectorSubset(
  target: IndexableValue,
  index: RValue | undefined,
  replacement: RValue,
  context: OperatorContext,
  mutateOwned = false,
): ReplacedValue {
  // [<- turns a pairlist into an ordinary undimensioned list before index resolution.
  // Matrix subscripts then act as a flat vector, including zero-length selections.
  if (target.type === "pairlist") {
    const attributes = new Map(target.attributes);
    attributes.delete("dim");
    attributes.delete("dimnames");
    target = { type: "list", values: target.values, length: target.length, attributes };
  }
  if (target.type === "list" && Boolean(isDataFrame(target)))
    return runFrameProgramNow(replaceFrame(target, [index], replacement, false, context), context);
  if (isFactorVector(target))
    return replaceFactor(target, replacement, context, (codes, value) =>
      replaceVectorSubset(codes, index, value, context),
    );
  const value = subsetReplacement(target, replacement, context);
  if (leavesEmptyTarget(target, value)) return target;
  if (vectorDimensions(target)?.length === 1)
    return replaceOneDimensional(target, (vector) =>
      replaceVectorSubset(vector, index, value, context),
    );
  const selection = resolveReplacementSelection(target, index);
  const output = replaceVectorSubsetResolved(
    target,
    value,
    context,
    selection,
    index?.type === "character",
    mutateOwned,
  );
  return restoreReplacementMissingNames(output, selection);
}

/**
 * `[<-` and `[[<-` on NULL. The first starts from a bare empty vector of the value's storage type
 * and the second from an empty list.
 */
export function replaceNullTarget(
  indices: readonly (RValue | undefined)[],
  replacement: RValue,
  element: boolean,
  context: OperatorContext,
): RValue {
  if (replacement.type === "null") return R_NULL;
  if (element) {
    if (indices.length !== 1)
      throw new REvaluationError("NRE2202", "[[ ]] improper number of subscripts");
    if (indices[0] === undefined) throw new REvaluationError("NRE2204", "missing subscript");
    return replaceVectorElement(listValue([]), indices[0], replacement, context);
  }
  // The length of an environment is the number of its bindings.
  const supplied =
    replacement.type === "environment"
      ? replacement.bindings.size
      : "length" in replacement
        ? replacement.length
        : 1;
  if (supplied === 0) return R_NULL;
  if (replacement.type === "pairlist")
    throw new RTypeMismatchError("NRT3306", notSubsettableMessage(R_NULL));
  if (replacement.type === "language" || replacement.type === "formula")
    throw new RTypeMismatchError("NRT3129", "unimplemented type 'NULL' in 'coercePairList'");
  if (!isVector(replacement) && replacement.type !== "expression")
    throw new RTypeMismatchError(
      "NRT3129",
      `invalid type/length (${storageTypeName(replacement)}/0) in vector allocation`,
    );
  if (indices.length > 1)
    throw new REvaluationError(
      "NRE2204",
      indices.length === 2
        ? "incorrect number of subscripts on matrix"
        : "incorrect number of subscripts",
    );
  if (replacement.type === "expression")
    // An expression starts from one NULL cell.
    return replaceExpressionSubset(
      expressionValue([embeddedValueAst(R_NULL)]),
      indices[0],
      replacement,
      context,
    );
  return replaceVectorSubset(
    replacement.type === "list" ? listValue([]) : subsetAtomic(replacement, [], undefined, context),
    indices[0],
    replacement,
    context,
  );
}

/**
 * The elements a `[<-` value supplies. A list takes a call, formula or expression apart, while an
 * atomic vector accepts an expression and no other language value.
 */
function subsetReplacement(
  target: RVector,
  value: RValue,
  context: OperatorContext,
): SubsetReplacement {
  if (isAtomic(value) || value.type === "null" || value.type === "list") return value;
  if (target.type !== "list") {
    if (value.type === "expression") return value;
    throw incompatibleReplacement(target, value);
  }
  if (value.type === "pairlist") return listValue(value.values);
  const parts = languageParts(value, context);
  if (parts === undefined) throw listCoercionError(value);
  return parts.values;
}

/** GNU R's error for a value that has no elements to put in a list. */
export function listCoercionError(value: RValue): RTypeMismatchError {
  return new RTypeMismatchError(
    "NRT3129",
    value.type === "symbol"
      ? "'symbol' object cannot be coerced to type 'list'"
      : value.type === "environment"
        ? "environments cannot be coerced to other types"
        : `cannot coerce type '${storageTypeName(value)}' to vector of type 'list'`,
  );
}

/** No elements assigned to none change nothing, whatever the subscripts, unless the type would. */
function leavesEmptyTarget(target: RVector, value: RValue): boolean {
  return (
    target.length === 0 &&
    "length" in value &&
    value.length === 0 &&
    (value.type === target.type || value.type === "list" || value.type === "expression")
  );
}

function replaceVectorSubsetResolved(
  target: RVector,
  replacement: SubsetReplacement,
  context: OperatorContext,
  selection: ReplacementSelection,
  named: boolean,
  mutateOwned: boolean,
): RVector | RExpression {
  // NULL deletes list elements but supplies no atomic ones.
  const deleting = replacement.type === "null" && target.type === "list";
  const replacementLength = deleting ? 1 : replacement.type === "null" ? 0 : replacement.length;
  if (replacementLength > 1 && selection.positions.some((position) => position === undefined)) {
    throw new REvaluationError("NRE2212", MISSING_REPLACEMENT_SUBSCRIPT);
  }
  const selected = selection.positions.flatMap((position) =>
    position === undefined ? [] : [position],
  );
  if (selection.positions.length > 0 && replacementLength === 0) {
    if (
      target.type !== "list" &&
      isAtomic(replacement) &&
      (target.type === "raw") !== (replacement.type === "raw")
    )
      throw incompatibleReplacement(target, replacement);
    throw isAtomic(target)
      ? new RTypeMismatchError("NRT3129", "replacement has length zero", {
          details: {
            targetType: target.type,
            targetLength: target.length,
            selected,
            resultLength: selection.resultLength,
            replacementType: replacement.type,
            replacementLength,
          },
        })
      : new REvaluationError("NRE2213", "replacement has length zero");
  }
  const { resultLength } = selection;
  if (deleting && selected.length > 0) {
    const removed = new Set(selected);
    const kept = Array.from({ length: resultLength }, (_, position) => position).filter(
      (position) => !removed.has(position),
    );
    const names = vectorNames(target) === undefined ? undefined : selection.names;
    context.allocate(kept.length);
    // Subscripts past the end extend the list before they delete, which drops its shape.
    const source = resultLength === target.length ? target : withoutShape(target);
    return cloneListLike(
      source,
      kept.map((position) => target.values[position] ?? R_NULL),
      names && kept.map((position) => names[position] ?? ""),
      kept,
    );
  }
  if (selected.length > 0 && selected.length % replacementLength !== 0)
    replacementLengthWarning(context);
  if (
    target.type !== "list" &&
    (replacement.type === "null" || (replacement.type !== "list" && isAtomic(replacement)))
  )
    return replacement.type === "null" && resultLength === target.length
      ? target
      : replaceAtomic(
          target,
          selected,
          replacement.type === "null" ? target : replacement,
          resultLength,
          selection.names,
          context,
          mutateOwned,
        );
  if (target.type === "list" && selected.length === 0 && resultLength === target.length)
    return target;
  // The storage type changes even when no element does.
  const values: RValue[] = Array.from({ length: resultLength }, (_, position) =>
    position >= target.length
      ? R_NULL
      : target.type === "list"
        ? target.values[position]!
        : subsetAtomic(target, [position], undefined, context),
  );
  const parts = replacement.type === "expression" ? languageParts(replacement, context) : undefined;
  const source = parts?.values ?? replacement;
  for (let offset = 0; offset < selected.length; offset += 1) {
    context.checkpoint();
    values[selected[offset] ?? 0] = listReplacementItem(
      source,
      offset % replacementLength,
      context,
    );
  }
  context.allocate(values.length);
  if (target.type === "list") return cloneListLike(target, values, selection.names);
  if (parts !== undefined)
    return expressionFromParts(
      withNewNames(values, target, selection, named),
      parts.nodes,
      context,
    );
  return withReplacementNames(listValue(values), target, selection.names);
}

/** `x[[index]] <- replacement` on a variable, where a pairlist left without elements is NULL. */
export function assignVectorElement(
  target: IndexableValue,
  index: RValue,
  replacement: RValue,
  context: OperatorContext,
  mutateOwned = false,
): RValue {
  const output = replaceVectorElement(target, index, replacement, context, mutateOwned);
  return output.type === "pairlist" && output.length === 0 ? R_NULL : output;
}

/** Replace one exact `[[` element. */
export function replaceVectorElement(
  target: IndexableValue,
  index: RValue,
  replacement: RValue,
  context: OperatorContext,
  mutateOwned = false,
): ReplacedValue {
  if (target.type === "list" && Boolean(isDataFrame(target)))
    return runFrameProgramNow(replaceFrame(target, [index], replacement, true, context), context);
  if (isFactorVector(target))
    return replaceFactor(target, replacement, context, (codes, value) =>
      replaceVectorElement(codes, index, value, context),
    );
  if (isAtomic(target)) assertSingleReplacement(replacement);
  if (isVector(target) && vectorDimensions(target)?.length === 1)
    return replaceOneDimensional(target, (vector) =>
      replaceVectorElement(vector, index, replacement, context),
    );
  if (
    (target.type === "list" || target.type === "pairlist") &&
    (index.type === "integer" || index.type === "double" || index.type === "character") &&
    index.length > 1
  ) {
    const head = scalarSubscript(index, 0);
    const tail = subsetVector(
      index,
      integerVector(Array.from({ length: index.length - 1 }, (_, offset) => offset + 2)),
      context,
    );
    const nested = extractVectorElement(target, head, context, true);
    if (!isVector(nested) && nested.type !== "pairlist") {
      throw new RTypeMismatchError(
        "NRT3312",
        "Recursive [[ replacement reached a non-vector value before the final subscript.",
      );
    }
    const updated = replaceVectorElement(nested, tail, replacement, context);
    return replaceVectorElement(target, head, updated, context);
  }
  const selection = resolveElementReplacement(target, index, replacement.type === "null");
  const output = replaceVectorElementResolved(
    target,
    replacement,
    context,
    selection,
    index.type === "character",
    mutateOwned,
  );
  return restoreReplacementMissingNames(output, selection);
}

function withoutShape<T extends RVector>(target: T): T {
  const attributes = new Map(target.attributes);
  attributes.delete("dim");
  attributes.delete("dimnames");
  return { ...target, attributes };
}

/**
 * One subscript addresses a one-dimensional array as a vector named by its dimnames, so it can
 * extend or delete. The shape survives only while the length and storage kind do.
 */
function replaceOneDimensional(
  target: RVector,
  replace: (vector: RVector) => ReplacedValue,
): ReplacedValue {
  const attributes = new Map(withoutShape(target).attributes);
  const dimNames = target.attributes.get("dimnames");
  const names = dimNames?.type === "list" ? dimNames.values[0] : undefined;
  if (names?.type === "character") attributes.set("names", names);
  const updated = replace({ ...target, attributes });
  return updated.type !== "expression" &&
    updated.length === target.length &&
    (updated.type === "list") === (target.type === "list")
    ? { ...updated, attributes: target.attributes }
    : updated;
}

/** An atomic vector that becomes an expression loses its names, and only a new one is kept. */
function withNewNames(
  values: readonly RValue[],
  target: IndexableValue,
  selection: ReplacementSelection,
  named: boolean,
): RList {
  return named && selection.resultLength > target.length
    ? listValue(
        values,
        selection.names?.map((name, position) => (position < target.length ? "" : name)),
      )
    : listValue(values);
}

/** An atomic element takes exactly one value, whatever the subscripts are. */
function assertSingleReplacement(value: RValue): void {
  const length = value.type === "null" ? 0 : "length" in value ? value.length : 1;
  if (length === 0) throw new REvaluationError("NRE2213", "replacement has length zero");
  if (length > 1)
    throw new REvaluationError("NRE2204", "more elements supplied than there are to replace");
}

function replaceVectorElementResolved(
  target: IndexableValue,
  replacement: RValue,
  context: OperatorContext,
  selection: ReplacementSelection,
  named: boolean,
  mutateOwned = false,
): ReplacedValue {
  // A pairlist or call can select no element or several.
  if (selection.positions.length === 0) return target;
  const position = selection.positions[0] ?? 0;
  if (target.type === "list" || target.type === "pairlist") {
    if (replacement.type === "null") {
      if (position >= target.length) {
        if (target.type === "list") return target;
        throw new REvaluationError("NRE2202", "subscript out of bounds");
      }
      const removed = new Set(selection.positions);
      const kept = Array.from({ length: target.length }, (_, index) => index).filter(
        (index) => !removed.has(index),
      );
      context.allocate(kept.length);
      return cloneListLike(
        target,
        kept.map((index) => target.values[index] ?? R_NULL),
        selection.names && kept.map((index) => selection.names?.[index] ?? ""),
        kept,
      );
    }
    if (selection.positions.length > 1)
      throw new REvaluationError("NRE2204", "invalid subscript in list assign");
    const values = Array.from(
      { length: selection.resultLength },
      (_, offset) => target.values[offset] ?? R_NULL,
    );
    values[position] = replacement;
    context.allocate(values.length);
    return cloneListLike(target, values, selection.names);
  }
  if (replacement.type === "list" || replacement.type === "expression") {
    const names = target.attributes.get("names");
    const elements = listValue(
      Array.from({ length: target.length }, (_, offset) =>
        subsetAtomic(target, [offset], undefined, context),
      ),
    );
    context.allocate(target.length);
    if (replacement.type === "expression") {
      const values: RValue[] = Array.from(
        { length: selection.resultLength },
        (_, offset) => elements.values[offset] ?? R_NULL,
      );
      values[position] = replacement;
      return expressionFromParts(
        withNewNames(values, target, selection, named),
        new Map(),
        context,
      );
    }
    return replaceVectorElementResolved(
      names === undefined ? elements : withAttribute(elements, "names", names),
      replacement,
      context,
      selection,
      named,
    );
  }
  if (!isAtomic(replacement))
    throw new RTypeMismatchError("NRT3130", incompatibleReplacement(target, replacement).message);
  return replaceAtomic(
    target,
    [position],
    replacement,
    selection.resultLength,
    selection.names,
    context,
    mutateOwned,
  );
}

/** Prepare ordinary `$<-` storage after dispatch; the evaluator signals any coercion warning. */
export function prepareListMemberTarget(
  target: RValue,
  context: OperatorContext,
  quoteNode: (node: AstNode) => RValue,
): { readonly target: ListLike; readonly coercedAtomic: boolean } {
  context.checkpoint();
  if (target.type === "list" || target.type === "pairlist") {
    return { target, coercedAtomic: false };
  }
  if (isAtomic(target)) {
    context.allocate(target.length);
    let output = listValue(
      Array.from({ length: target.length }, (_, position) =>
        subsetAtomic(target, [position], undefined, context),
      ),
    );
    const names = target.attributes.get("names");
    if (names !== undefined) output = withAttribute(output, "names", names);
    return { target: output, coercedAtomic: true };
  }
  if (target.type === "expression") {
    context.allocate(target.values.length);
    return {
      target: {
        ...listValue(
          target.values.map((node) => {
            context.checkpoint();
            return quoteNode(node);
          }),
        ),
        attributes: new Map(target.attributes),
      },
      coercedAtomic: false,
    };
  }
  const type =
    target.type === "builtin"
      ? target.definition.formals !== undefined
        ? "closure"
        : target.definition.kind === "special"
          ? "special"
          : "builtin"
      : target.type === "formula"
        ? "language"
        : target.type === "null"
          ? "NULL"
          : target.type === "dots"
            ? "..."
            : target.type;
  throw new RTypeMismatchError("NRT3304", `object of type '${type}' is not subsettable`);
}

/** Replace one exact member, or append an unnamed member when its name is omitted.
 * The caller distinguishes an omitted name from an invalid explicitly empty character name.
 */
export function replaceListMember(
  target: RValue,
  name: string | undefined,
  replacement: RValue,
  context: OperatorContext,
): RValue {
  if (target.type !== "list" && target.type !== "pairlist") {
    throw new RTypeMismatchError(
      "NRT3304",
      isAtomic(target) ? "$ operator is invalid for atomic vectors" : notSubsettableMessage(target),
    );
  }
  const existingNames = vectorNames(target) ?? Array.from({ length: target.length }, () => "");
  const names = [...existingNames];
  const values = [...target.values];
  const position = name === undefined ? -1 : names.indexOf(name);
  if (replacement.type === "null") {
    if (position < 0) return target;
    names.splice(position, 1);
    values.splice(position, 1);
    context.allocate(values.length);
    if (target.type === "pairlist" && values.length === 0) return R_NULL;
    return cloneMemberListLike(
      target,
      values,
      names,
      Array.from({ length: target.length }, (_, index) => index).filter(
        (index) => index !== position,
      ),
    );
  }
  if (position < 0) {
    names.push(name ?? "");
    values.push(replacement);
  } else {
    values[position] = replacement;
  }
  context.allocate(values.length);
  return cloneMemberListLike(target, values, names);
}

function cloneMemberListLike<T extends ListLike>(
  target: T,
  values: readonly RValue[],
  names: readonly string[],
  sourcePositions?: readonly number[],
): T {
  if (target.type !== "pairlist") return cloneListLike(target, values, names, sourcePositions);
  // Pairlist member replacement retains all attributes, even dimensions after its length changes.
  const attributes = new Map(target.attributes);
  attributes.set("names", replacementNames(target, names, sourcePositions));
  return { ...target, values: Object.freeze([...values]), length: values.length, attributes };
}

export function resolveSubsetIndices(
  target: IndexableValue,
  index: RValue | undefined,
): SelectedIndex[] {
  if (index === undefined) return Array.from({ length: target.length }, (_, position) => position);
  switch (index.type) {
    case "null":
      return [];
    case "integer":
    case "double":
      return resolveNumericSubset(index, target.length);
    case "logical":
      return resolveLogicalSubset(index, target.length);
    case "character":
      return resolveCharacterSubset(index, vectorNames(target), target.attributes.get("names"));
    default:
      throw new RTypeMismatchError(
        "NRT3301",
        `invalid subscript type '${storageTypeName(index)}'`,
        { details: { type: index.type } },
      );
  }
}

function resolveReplacementSelection(
  target: IndexableValue,
  index: RValue | undefined,
): ReplacementSelection {
  if (index === undefined) {
    const names = vectorNames(target);
    return {
      positions: Array.from({ length: target.length }, (_, position) => position),
      resultLength: target.length,
      ...(names === undefined ? {} : { names }),
    };
  }
  const existingNames = vectorNames(target);
  if (index.type === "null") {
    return {
      positions: [],
      resultLength: target.length,
      ...(existingNames === undefined ? {} : { names: existingNames }),
    };
  }
  if (index.type === "character") {
    const names = [...(existingNames ?? Array.from({ length: target.length }, () => ""))];
    const positions: number[] = [];
    const missingNames: number[] = [];
    const sourceNames = target.attributes.get("names");
    for (let offset = 0; offset < index.length; offset += 1) {
      const missing = isMissing(index, offset);
      const name = missing ? "" : (index.values[offset] ?? "");
      const existing =
        name === ""
          ? -1
          : names.findIndex(
              (candidate, position) =>
                candidate === name &&
                !(sourceNames?.type === "character" && isMissing(sourceNames, position)) &&
                !missingNames.includes(position),
            );
      if (existing >= 0) positions.push(existing);
      else {
        positions.push(names.length);
        if (missing) missingNames.push(names.length);
        names.push(name);
      }
    }
    if (positions.length === 0) {
      return {
        positions,
        resultLength: target.length,
        ...(existingNames === undefined ? {} : { names: existingNames }),
      };
    }
    return { positions, resultLength: names.length, names, missingNames };
  }
  if (index.type === "integer" || index.type === "double") {
    const numeric = replacementNumericPositions(index, target.length);
    const resultLength = replacementResultLength(target.length, numeric);
    return {
      positions: numeric,
      resultLength,
      ...extendNames(existingNames, resultLength),
    };
  }
  if (index.type === "logical") {
    if (index.length === 0) {
      return {
        positions: [],
        resultLength: target.length,
        ...(existingNames === undefined ? {} : { names: existingNames }),
      };
    }
    const positions: SelectedIndex[] = [];
    const inspectedLength = Math.max(target.length, index.length);
    for (let position = 0; position < inspectedLength; position += 1) {
      const source = position % index.length;
      if (isMissing(index, source)) positions.push(undefined);
      else if (index.values[source] === 1) positions.push(position);
    }
    const resultLength = inspectedLength;
    return {
      positions,
      resultLength,
      ...extendNames(existingNames, resultLength),
    };
  }
  throw new RTypeMismatchError("NRT3301", `invalid subscript type '${storageTypeName(index)}'`, {
    details: { type: index.type },
  });
}

function resolveElementReplacement(
  target: IndexableValue,
  index: RValue,
  deleting: boolean,
): ReplacementSelection {
  if (index.type === "character") {
    if (index.length !== 1) throw subscriptLengthError(index.length);
    const name = isMissing(index, 0) ? "NA" : (index.values[0] ?? "");
    const names = target.attributes.get("names");
    const position =
      name !== "" && names?.type === "character"
        ? names.values.findIndex(
            (value, offset) => (isMissing(names, offset) ? "NA" : value) === name,
          )
        : -1;
    if (position >= 0)
      return {
        positions: [position],
        resultLength: target.length,
        ...extendNames(vectorNames(target), target.length),
      };
    return resolveReplacementSelection(target, index);
  }
  if (index.type === "null") throw subscriptLengthError(0);
  if (index.type !== "integer" && index.type !== "double" && index.type !== "logical")
    throw new RTypeMismatchError("NRT3303", `invalid subscript type '${storageTypeName(index)}'`);
  if (index.length !== 1) throw subscriptLengthError(index.length);
  // A missing integer lies below every position, and a missing number beyond them all.
  const source = !isMissing(index, 0)
    ? Math.trunc(index.values[0] ?? 0)
    : index.type === "double"
      ? Infinity
      : -Infinity;
  const { length } = target;
  // A pairlist or call takes a zero or negative subscript as `[` does, so it can select nothing.
  if (target.type === "pairlist" && length > 0 && !(source >= 1 && Number.isFinite(source))) {
    const positions: number[] = [];
    if (source !== 0 && Number.isFinite(source))
      for (let position = 0; position < length; position += 1)
        if (position !== -source - 1) positions.push(position);
    return { positions, resultLength: length, ...extendNames(vectorNames(target), length) };
  }
  if (Number.isNaN(source) || source === Infinity) {
    // Deleting beyond the end of a list changes nothing.
    if (deleting && target.type === "list") return { positions: [], resultLength: length };
    throw new REvaluationError("NRE2202", "[[ ]] subscript out of bounds");
  }
  let position = source - 1;
  if (source < 1) {
    // A negative element subscript can only name the other of two elements.
    if (length !== 2 || (source !== -1 && source !== -2))
      throw new REvaluationError(
        "NRE2205",
        `attempt to select ${source !== 0 && length > 1 ? "more" : "less"} than one element in ${
          index.type === "double" ? "OneIndex <real>" : "integerOneIndex"
        }`,
      );
    position = 2 + source;
  }
  const resultLength = Math.max(length, position + 1);
  return {
    positions: [position],
    resultLength,
    ...extendNames(vectorNames(target), resultLength),
  };
}

function subscriptLengthError(length: number): REvaluationError {
  return new REvaluationError(
    "NRE2204",
    length === 0
      ? "attempt to select less than one element in OneIndex"
      : "attempt to select more than one element in vectorIndex",
  );
}

export function replacementNumericPositions(
  index: RIntegerVector | RDoubleVector,
  targetLength: number,
): SelectedIndex[] {
  const values: (number | undefined)[] = [];
  let hasPositive = false;
  let hasNegative = false;
  for (let position = 0; position < index.length; position += 1) {
    if (isMissing(index, position)) {
      values.push(undefined);
      continue;
    }
    const source = index.values[position] ?? 0;
    if (!Number.isFinite(source)) {
      values.push(undefined);
      continue;
    }
    const value = Math.trunc(source);
    if (value > 0) hasPositive = true;
    if (value < 0) hasNegative = true;
    values.push(value);
  }
  if (hasPositive && hasNegative) {
    throw new REvaluationError("NRE2201", "only 0's may be mixed with negative subscripts");
  }
  if (hasNegative) {
    if (values.some((value) => value === undefined)) {
      throw new REvaluationError("NRE2203", "only 0's may be mixed with negative subscripts");
    }
    const excluded = new Set(
      values
        .filter((value): value is number => value !== undefined && value < 0)
        .map((value) => Math.abs(value)),
    );
    return Array.from({ length: targetLength }, (_, position) => position).filter(
      (position) => !excluded.has(position + 1),
    );
  }
  return values
    .filter((value) => value !== 0)
    .map((value) => (value === undefined ? value : value - 1));
}

function replacementResultLength(
  targetLength: number,
  positions: readonly SelectedIndex[],
): number {
  return positions.reduce<number>(
    (length, position) => (position === undefined ? length : Math.max(length, position + 1)),
    targetLength,
  );
}

function extendNames(
  names: readonly string[] | undefined,
  length: number,
): { readonly names?: readonly string[] } {
  return names === undefined
    ? {}
    : {
        names: Array.from({ length }, (_, position) => names[position] ?? ""),
      };
}

function resolveAxisIndices(
  length: number,
  index: RValue | undefined,
  names: readonly string[] | undefined,
): SelectedIndex[] {
  const axis = integerVector(Array.from({ length }, (_, position) => position + 1));
  return resolveSubsetIndices(names === undefined ? axis : withNames(axis, names), index);
}

function resolveArrayAxisIndices(
  length: number,
  index: RValue | undefined,
  names: readonly string[] | undefined,
  context: OperatorContext,
  nameAttribute?: RValue,
): SelectedIndex[] {
  if (index === undefined) {
    return Array.from({ length }, (_, position) => position);
  }
  if (index.type === "null") return [];
  if (index.type === "logical" && index.length > length) {
    throw new REvaluationError("NRE2218", "(subscript) logical subscript too long");
  }
  if (index.type === "character") {
    const selected = resolveCharacterSubset(index, names, nameAttribute);
    if (selected.some((position) => position === undefined)) {
      throw new REvaluationError("NRE2202", "subscript out of bounds");
    }
    return selected;
  }
  if (index.type === "integer" || index.type === "double") {
    const values = new Int32Array(index.length);
    const missing = new Uint8Array(index.length);
    let outsideIntegerRange = false;
    for (let position = 0; position < index.length; position += 1) {
      if (isMissing(index, position)) {
        missing[position] = 1;
        continue;
      }
      const source = index.values[position] ?? 0;
      if (
        Number.isNaN(source) ||
        !Number.isFinite(source) ||
        source < -2_147_483_648 ||
        source > 2_147_483_647
      ) {
        missing[position] = 1;
        if (!Number.isNaN(source)) outsideIntegerRange = true;
        continue;
      }
      const value = Math.trunc(source);
      if (value > length) {
        throw new REvaluationError("NRE2202", "subscript out of bounds");
      }
      values[position] = value;
    }
    if (outsideIntegerRange) {
      context.warn({
        code: "NRW1007",
        message: "NAs introduced by coercion to integer range",
      });
    }
    const axis = integerVector(Array.from({ length }, (_, position) => position + 1));
    const coerced = integerVector(values, compactMask(missing));
    return resolveSubsetIndices(names === undefined ? axis : withNames(axis, names), coerced);
  }
  return resolveAxisIndices(length, index, names);
}

function selectedAxisNames(
  selected: readonly SelectedIndex[],
  names: RValue | undefined,
  context: OperatorContext,
): AtomicVector | undefined {
  if (names?.type !== "character" || selected.length === 0) return undefined;
  return subsetAtomic(names, selected, undefined, context);
}

function selectedDimensionNames(
  source: RList,
  names: readonly RValue[],
  axes: readonly number[],
  context: OperatorContext,
): RList {
  const output = listValue(names);
  const labels = source.attributes.get("names");
  return labels?.type === "character"
    ? withAttribute(output, "names", subsetAtomic(labels, axes, undefined, context))
    : output;
}

function arrayPositions(
  selectedAxes: readonly (readonly SelectedIndex[])[],
  dimensions: readonly number[],
): SelectedIndex[] {
  let positions: SelectedIndex[] = [0];
  let stride = 1;
  for (const [axis, selected] of selectedAxes.entries()) {
    const expanded: SelectedIndex[] = [];
    for (const axisPosition of selected) {
      for (const existing of positions) {
        expanded.push(
          axisPosition === undefined || existing === undefined
            ? undefined
            : existing + axisPosition * stride,
        );
      }
    }
    positions = expanded;
    stride *= dimensions[axis] ?? 0;
  }
  return positions;
}

function coordinateMatrixSelection(
  target: IndexableValue,
  index: RValue,
  context: OperatorContext,
): SelectedIndex[] {
  const dimensions = vectorDimensions(target);
  if (dimensions === undefined)
    throw new RTypeMismatchError("NRT3316", "incorrect number of dimensions");
  return coordinateMatrixPositions(
    index,
    dimensions,
    arrayDimensionNames(target, dimensions)?.axes,
    context,
  ).flatMap((position) => (position === null ? [] : [position]));
}

/**
 * The position each row of a coordinate matrix addresses: undefined with a missing coordinate and
 * null with a zero one, which selects nothing.
 */
export function coordinateMatrixPositions(
  index: RValue,
  dimensions: readonly number[],
  names: readonly (readonly string[] | undefined)[] | undefined,
  context: OperatorContext,
): (number | undefined | null)[] {
  const indexDimensions =
    isVector(index) || index.type === "pairlist" ? vectorDimensions(index) : undefined;
  if (
    (index.type !== "integer" && index.type !== "double" && index.type !== "character") ||
    indexDimensions?.length !== 2 ||
    indexDimensions[1] !== dimensions.length
  )
    throw new RTypeMismatchError(
      "NRT3316",
      "A coordinate matrix must be numeric or character, with one column per array dimension.",
    );

  const rows = indexDimensions[0] ?? 0;
  const positions: (number | undefined | null)[] = [];
  let outsideIntegerRange = false;
  for (let row = 0; row < rows; row += 1) {
    let offset = 0;
    let stride = 1;
    let missing = false;
    let skipped = false;
    for (let axis = 0; axis < dimensions.length; axis += 1) {
      const source = row + axis * rows;
      if (isMissing(index, source)) {
        missing = true;
        stride *= dimensions[axis] ?? 0;
        continue;
      }
      if (index.type === "character") {
        const name = index.values[source] ?? "";
        const coordinate = names?.[axis]?.indexOf(name) ?? -1;
        if (coordinate < 0) {
          throw new REvaluationError("NRE2202", "subscript out of bounds");
        }
        offset += coordinate * stride;
        stride *= dimensions[axis] ?? 0;
        continue;
      }

      const value = index.values[source] ?? 0;
      if (
        Number.isNaN(value) ||
        !Number.isFinite(value) ||
        value < -2_147_483_648 ||
        value > 2_147_483_647
      ) {
        missing = true;
        if (!Number.isNaN(value)) outsideIntegerRange = true;
        stride *= dimensions[axis] ?? 0;
        continue;
      }
      const coordinate = Math.trunc(value);
      if (coordinate < 0) {
        throw new REvaluationError(
          "NRE2219",
          "negative values are not allowed in a matrix subscript",
        );
      }
      if (coordinate === 0) skipped = true;
      else if (coordinate > (dimensions[axis] ?? 0)) {
        throw new REvaluationError("NRE2202", "subscript out of bounds");
      } else {
        offset += (coordinate - 1) * stride;
      }
      stride *= dimensions[axis] ?? 0;
    }
    positions.push(skipped ? null : missing ? undefined : offset);
    context.checkpoint();
  }
  if (outsideIntegerRange) {
    context.warn({
      code: "NRW1007",
      message: "NAs introduced by coercion to integer range",
    });
  }
  return positions;
}

function arrayDimensionNames(
  target: IndexableValue,
  dimensions: readonly number[],
): ArrayDimensionNames | undefined {
  const attribute = target.attributes.get("dimnames");
  if (attribute === undefined) return undefined;
  if (attribute.type !== "list" || attribute.length !== dimensions.length) {
    throw new RTypeMismatchError("NRT3312", "The array dimnames attribute is malformed.");
  }
  const axes = dimensions.map((length, axis) => dimensionNameAxis(attribute.values[axis], length));
  vectorNames(attribute);
  return { axes, value: attribute };
}

function dimensionNameAxis(
  value: RValue | undefined,
  length: number,
): readonly string[] | undefined {
  if (value === undefined || value.type === "null") return undefined;
  if (value.type !== "character" || value.length !== length) {
    throw new RTypeMismatchError("NRT3312", "The array dimnames attribute is malformed.");
  }
  return value.values;
}

/** Character row selectors use exact, then unique-prefix matching; ambiguity selects NA. */
export function resolveDataFrameSubsetRows(
  length: number,
  index: RValue | undefined,
  names: readonly string[],
  context: OperatorContext,
): readonly SelectedIndex[] {
  if (index?.type !== "character") return resolveAxisIndices(length, index, names);
  context.allocate(names.length + index.length);
  const exact = new Map<string, number>();
  for (let row = 0; row < names.length; row += 1) {
    context.checkpoint();
    if (!exact.has(names[row]!)) exact.set(names[row]!, row);
  }
  let sorted: readonly number[] | undefined;
  return Array.from({ length: index.length }, (_, at) => {
    context.checkpoint();
    if (isMissing(index, at)) return undefined;
    const prefix = index.values[at]!;
    if (prefix === "") return undefined;
    const matched = exact.get(prefix);
    if (matched !== undefined) return matched;
    sorted ??= sortedRowOrder(names, context);
    let low = 0;
    let high = sorted.length;
    while (low < high) {
      context.checkpoint();
      const middle = (low + high) >>> 1;
      if (names[sorted[middle]!]! < prefix) low = middle + 1;
      else high = middle;
    }
    const row = sorted[low];
    if (row === undefined || !names[row]!.startsWith(prefix)) return undefined;
    const next = sorted[low + 1];
    return next !== undefined && names[next]!.startsWith(prefix) ? undefined : row;
  });
}

function sortedRowOrder(names: readonly string[], context: OperatorContext): readonly number[] {
  context.allocate(names.length);
  return Array.from({ length: names.length }, (_, row) => row).sort((left, right) => {
    context.checkpoint();
    const a = names[left]!;
    const b = names[right]!;
    return a < b ? -1 : a > b ? 1 : left - right;
  });
}

export function subsetExpressionRows(
  expression: RExpression,
  selectedRows: readonly SelectedIndex[],
  context: OperatorContext,
): RExpression {
  if (selectedRows.some((row) => row === undefined || expression.values[row] === undefined)) {
    throw new RUnsupportedFeatureError(
      "NRU6184",
      "Missing or out-of-range data-frame rows for expression columns are not implemented.",
    );
  }
  const values = Object.freeze(selectedRows.map((row) => expression.values[row as number]!));
  const attributes = new Map(expression.attributes ?? []);
  const sourceReferences = attributes.get("srcref");
  if (sourceReferences?.type === "list" && sourceReferences.length === expression.values.length) {
    attributes.set(
      "srcref",
      subsetVector(
        sourceReferences,
        integerVector(selectedRows.map((row) => (row as number) + 1)),
        context,
      ),
    );
  }
  context.allocate(values.length);
  return { type: "expression", values, length: values.length, attributes };
}

function resolveNumericSubset(
  index: RIntegerVector | RDoubleVector,
  targetLength: number,
): SelectedIndex[] {
  const values: (number | undefined)[] = [];
  let hasPositive = false;
  let hasNegative = false;
  for (let position = 0; position < index.length; position += 1) {
    if (isMissing(index, position)) {
      values.push(undefined);
      continue;
    }
    const source = index.values[position] ?? 0;
    if (!Number.isFinite(source)) {
      values.push(undefined);
      continue;
    }
    const value = Math.trunc(source);
    if (value > 0) hasPositive = true;
    if (value < 0) hasNegative = true;
    values.push(value);
  }
  if (hasPositive && hasNegative) {
    throw new REvaluationError("NRE2201", "only 0's may be mixed with negative subscripts");
  }
  if (hasNegative) {
    if (values.some((value) => value === undefined)) {
      throw new REvaluationError("NRE2203", "only 0's may be mixed with negative subscripts");
    }
    const excluded = new Set(
      values
        .filter((value): value is number => value !== undefined && value < 0)
        .map((value) => Math.abs(value)),
    );
    return Array.from({ length: targetLength }, (_, position) => position).filter(
      (position) => !excluded.has(position + 1),
    );
  }
  return values
    .filter((value) => value !== 0)
    .map((value) => (value === undefined || value > targetLength ? undefined : value - 1));
}

function resolveLogicalSubset(index: RLogicalVector, targetLength: number): SelectedIndex[] {
  if (index.length === 0) return [];
  const selected: SelectedIndex[] = [];
  const length = Math.max(targetLength, index.length);
  for (let position = 0; position < length; position += 1) {
    const indexPosition = position % index.length;
    if (isMissing(index, indexPosition)) {
      selected.push(undefined);
    } else if (index.values[indexPosition] === 1) {
      selected.push(position < targetLength ? position : undefined);
    }
  }
  return selected;
}

function resolveCharacterSubset(
  index: RCharacterVector,
  names: readonly string[] | undefined,
  nameAttribute?: RValue,
): SelectedIndex[] {
  return Array.from({ length: index.length }, (_, position) => {
    if (isMissing(index, position) || names === undefined) return undefined;
    const name = index.values[position] ?? "";
    if (name === "") return undefined;
    const match = names.findIndex(
      (candidate, offset) =>
        candidate === name &&
        !(nameAttribute?.type === "character" && isMissing(nameAttribute, offset)),
    );
    return match < 0 ? undefined : match;
  });
}

function resolveExactIndex(
  target: IndexableValue,
  index: RValue,
  exact: boolean | null,
  context: OperatorContext,
): number | undefined {
  if (index.type === "character") {
    if (index.length !== 1) {
      throw new REvaluationError(
        "NRE2204",
        index.length === 0
          ? "attempt to select less than one element in get1index"
          : "attempt to select more than one element in vectorIndex",
      );
    }
    if (isMissing(index, 0) || (index.values[0] ?? "") === "") return undefined;
    const names = namesForMatching(target, "");
    if (names === undefined) return undefined;
    const name = index.values[0] ?? "";
    const position = names.indexOf(name);
    if (position >= 0 || exact === true) return position < 0 ? undefined : position;
    const partial = uniquePartialNameIndex(names, name);
    if (partial !== undefined && exact === null) {
      context.warn({
        code: "NRW1008",
        message: `partial match of '${name}' to '${names[partial] ?? ""}'`,
      });
    }
    return partial;
  }
  if (index.type === "null")
    throw new REvaluationError("NRE2204", "attempt to select less than one element in get1index");
  if (index.type !== "integer" && index.type !== "double" && index.type !== "logical")
    throw new RTypeMismatchError("NRT3303", `invalid subscript type '${storageTypeName(index)}'`);
  if (index.length !== 1) {
    throw new REvaluationError(
      "NRE2204",
      index.length === 0
        ? "attempt to select less than one element in get1index"
        : "attempt to select more than one element in vectorIndex",
    );
  }
  if (isMissing(index, 0)) return undefined;
  const source = index.values[0] ?? 0;
  if (source === -Infinity)
    throw new REvaluationError("NRE2205", "invalid negative subscript in get1index <real>");
  if (!Number.isFinite(source)) return undefined;
  const value = Math.trunc(source);
  if (value > 0) return value - 1;
  // A negative element subscript can only name the other of two elements.
  if (value < 0 && target.length === 2 && value >= -2) return 2 + value;
  throw new REvaluationError(
    "NRE2205",
    index.type !== "double"
      ? `attempt to select ${value === 0 ? "less" : "more"} than one element in integerOneIndex`
      : value === 0
        ? "attempt to select less than one element in get1index <real>"
        : "invalid negative subscript in get1index <real>",
  );
}

function namesForMatching(
  target: IndexableValue,
  missingText: string,
): readonly string[] | undefined {
  const names = vectorNames(target);
  const attribute = target.attributes.get("names");
  return attribute?.type === "character" && attribute.missing !== undefined
    ? names?.map((name, index) => (isMissing(attribute, index) ? missingText : name))
    : names;
}

function uniquePartialNameIndex(names: readonly string[], prefix: string): number | undefined {
  if (prefix === "") return undefined;
  const matches = names.flatMap((name, index) => (name.startsWith(prefix) ? [index] : []));
  return matches.length === 1 ? matches[0] : undefined;
}

/**
 * Copy elements by position into a value without attributes. This is storage work inside another
 * operation: it counts against the allocation budget and not as evaluation steps.
 */
export function copyElements(
  target: RVector | RPairlist,
  selected: readonly SelectedIndex[],
  context: OperatorContext,
): RVector {
  return copyElementsBy(target, selected.length, (output) => selected[output], context);
}

/** Copy the elements that a function selects, charging for them before any are listed. */
export function copyElementsBy(
  target: RVector | RPairlist,
  length: number,
  select: (output: number) => SelectedIndex,
  context: OperatorContext,
): RVector {
  context.allocate(length);
  context.checkpoint();
  const selected = Array.from({ length }, (_, output) => select(output));
  return target.type === "list" || target.type === "pairlist"
    ? listValue(
        selected.map((position) =>
          position === undefined ? R_NULL : (target.values[position] ?? R_NULL),
        ),
      )
    : copyAtomic(target, selected);
}

function subsetAtomic(
  target: AtomicVector,
  selected: readonly SelectedIndex[],
  names: readonly string[] | undefined,
  context: OperatorContext,
): AtomicVector {
  for (let output = 0; output < selected.length; output += 1) context.checkpoint();
  const value = copyAtomic(target, selected);
  return names === undefined ? value : withExactNames(value, names);
}

function copyAtomic(target: AtomicVector, selected: readonly SelectedIndex[]): AtomicVector {
  const missing = new Uint8Array(selected.length);
  for (let output = 0; output < selected.length; output += 1) {
    const source = selected[output];
    if (source === undefined || isMissing(target, source)) missing[output] = 1;
  }
  const mask = compactMask(missing);
  let value: AtomicVector;
  switch (target.type) {
    case "logical":
      value = logicalVector(
        selected.map((position) => (position === undefined ? 0 : (target.values[position] ?? 0))),
        mask,
      );
      break;
    case "integer":
      value = integerVector(
        selected.map((position) => (position === undefined ? 0 : (target.values[position] ?? 0))),
        mask,
      );
      break;
    case "double":
      value = doubleVector(
        selected.map((position) => (position === undefined ? 0 : (target.values[position] ?? 0))),
        mask,
      );
      break;
    case "complex":
      value = complexVector(
        selected.map((position) => (position === undefined ? 0 : (target.real[position] ?? 0))),
        selected.map((position) =>
          position === undefined ? 0 : (target.imaginary[position] ?? 0),
        ),
        mask,
      );
      break;
    case "raw":
      value = rawVector(
        selected.map((position) => (position === undefined ? 0 : (target.values[position] ?? 0))),
      );
      break;
    case "character":
      value = characterVector(
        selected.map((position) => (position === undefined ? "" : (target.values[position] ?? ""))),
        mask,
        selected.map((position) =>
          position === undefined ? "unknown" : characterEncodingAt(target, position),
        ),
        selected.map((position) =>
          position === undefined ? new Uint8Array() : characterBytesAt(target, position),
        ),
      );
      break;
  }
  return value;
}

function exactNamesEqual(
  first: readonly string[] | undefined,
  second: readonly string[] | undefined,
): boolean {
  if (first === undefined || second === undefined) return first === second;
  return first.length === second.length && first.every((name, index) => name === second[index]);
}

function ownedGrowthCapacity(
  target: AtomicVector,
  resultLength: number,
  context: OperatorContext,
): number {
  const current = vectorStorageCapacity(target);
  if (current >= resultLength) return current;
  const doubled = Math.max(16, current * 2, resultLength);
  const capacity = Math.min(context.limits.maxVectorLength, doubled);
  context.allocate(capacity);
  return capacity;
}

function growOwnedAtomic(
  target: AtomicVector,
  selected: readonly number[],
  replacement: AtomicVector,
  resultLength: number,
  names: readonly string[] | undefined,
  context: OperatorContext,
): AtomicVector | undefined {
  if (
    resultLength <= target.length ||
    target === replacement ||
    target.type !== replacement.type ||
    target.type === "character" ||
    target.type === "raw" ||
    target.s4 === true ||
    target.attributes.size !== 0 ||
    names !== undefined ||
    selected.some((position) => position < 0 || position >= resultLength)
  ) {
    return undefined;
  }

  const oldCapacity = vectorStorageCapacity(target);
  const capacity = ownedGrowthCapacity(target, resultLength, context);
  const reusableMissing =
    target.missing !== undefined &&
    target.missing.byteOffset === 0 &&
    target.missing.buffer.byteLength >= capacity;
  const missingStorage = reusableMissing
    ? new Uint8Array(target.missing.buffer, 0, capacity)
    : new Uint8Array(capacity);
  if (!reusableMissing && target.missing !== undefined) missingStorage.set(target.missing);
  missingStorage.fill(1, target.length, resultLength);

  let output: AtomicVector;
  switch (target.type) {
    case "logical": {
      if (replacement.type !== "logical") return undefined;
      const reusable =
        oldCapacity >= capacity &&
        target.values.byteOffset === 0 &&
        target.values.buffer.byteLength >= capacity;
      const storage = reusable
        ? new Uint8Array(target.values.buffer, 0, capacity)
        : new Uint8Array(capacity);
      if (!reusable) storage.set(target.values);
      for (let index = 0; index < selected.length; index += 1) {
        const destination = selected[index] ?? 0;
        const source = index % replacement.length;
        storage[destination] = replacement.values[source] ?? 0;
        missingStorage[destination] = isMissing(replacement, source) ? 1 : 0;
        context.checkpoint();
      }
      output = {
        type: "logical",
        values: storage.subarray(0, resultLength),
        missing: missingStorage.subarray(0, resultLength),
        length: resultLength,
        attributes: target.attributes,
      };
      break;
    }
    case "integer": {
      if (replacement.type !== "integer") return undefined;
      const reusable =
        oldCapacity >= capacity &&
        target.values.byteOffset === 0 &&
        target.values.buffer.byteLength >= capacity * Int32Array.BYTES_PER_ELEMENT;
      const storage = reusable
        ? new Int32Array(target.values.buffer, 0, capacity)
        : new Int32Array(capacity);
      if (!reusable) storage.set(target.values);
      for (let index = 0; index < selected.length; index += 1) {
        const destination = selected[index] ?? 0;
        const source = index % replacement.length;
        storage[destination] = replacement.values[source] ?? 0;
        missingStorage[destination] = isMissing(replacement, source) ? 1 : 0;
        context.checkpoint();
      }
      output = {
        type: "integer",
        values: storage.subarray(0, resultLength),
        missing: missingStorage.subarray(0, resultLength),
        length: resultLength,
        attributes: target.attributes,
      };
      break;
    }
    case "double": {
      if (replacement.type !== "double") return undefined;
      const reusable =
        oldCapacity >= capacity &&
        target.values.byteOffset === 0 &&
        target.values.buffer.byteLength >= capacity * Float64Array.BYTES_PER_ELEMENT;
      const storage = reusable
        ? new Float64Array(target.values.buffer, 0, capacity)
        : new Float64Array(capacity);
      if (!reusable) storage.set(target.values);
      for (let index = 0; index < selected.length; index += 1) {
        const destination = selected[index] ?? 0;
        const source = index % replacement.length;
        storage[destination] = replacement.values[source] ?? 0;
        missingStorage[destination] = isMissing(replacement, source) ? 1 : 0;
        context.checkpoint();
      }
      output = {
        type: "double",
        values: storage.subarray(0, resultLength),
        missing: missingStorage.subarray(0, resultLength),
        length: resultLength,
        attributes: target.attributes,
      };
      break;
    }
    case "complex": {
      if (replacement.type !== "complex") return undefined;
      const reusable =
        oldCapacity >= capacity &&
        target.real.byteOffset === 0 &&
        target.imaginary.byteOffset === 0 &&
        target.real.buffer.byteLength >= capacity * Float64Array.BYTES_PER_ELEMENT &&
        target.imaginary.buffer.byteLength >= capacity * Float64Array.BYTES_PER_ELEMENT;
      const real = reusable
        ? new Float64Array(target.real.buffer, 0, capacity)
        : new Float64Array(capacity);
      const imaginary = reusable
        ? new Float64Array(target.imaginary.buffer, 0, capacity)
        : new Float64Array(capacity);
      if (!reusable) {
        real.set(target.real);
        imaginary.set(target.imaginary);
      }
      for (let index = 0; index < selected.length; index += 1) {
        const destination = selected[index] ?? 0;
        const source = index % replacement.length;
        real[destination] = replacement.real[source] ?? 0;
        imaginary[destination] = replacement.imaginary[source] ?? 0;
        missingStorage[destination] = isMissing(replacement, source) ? 1 : 0;
        context.checkpoint();
      }
      output = {
        type: "complex",
        real: real.subarray(0, resultLength),
        imaginary: imaginary.subarray(0, resultLength),
        missing: missingStorage.subarray(0, resultLength),
        length: resultLength,
        attributes: target.attributes,
      };
      break;
    }
  }
  return registerVectorStorageCapacity(output, capacity);
}

function replaceAtomic(
  target: AtomicVector,
  selected: readonly number[],
  replacement: AtomicVector,
  resultLength: number,
  names: readonly string[] | undefined,
  context: OperatorContext,
  mutateOwned = false,
): AtomicVector {
  // Raw storage has no coercion to or from any other atomic type here.
  if ((target.type === "raw") !== (replacement.type === "raw"))
    throw incompatibleReplacement(target, replacement);
  const type = commonAtomicType(target, replacement);
  if (mutateOwned && type === target.type) {
    const grown = growOwnedAtomic(target, selected, replacement, resultLength, names, context);
    if (grown !== undefined) return grown;
  }
  if (
    mutateOwned &&
    target !== replacement &&
    resultLength === target.length &&
    type === target.type &&
    replacement.type === target.type &&
    selected.every((position) => position >= 0 && position < target.length) &&
    target.s4 !== true &&
    target.attributes.size === 0 &&
    names === undefined &&
    exactNamesEqual(names, vectorNames(target)) &&
    (replacement.missing === undefined || target.missing !== undefined) &&
    target.type !== "character"
  ) {
    for (let index = 0; index < selected.length; index += 1) {
      const destination = selected[index] ?? 0;
      const source = index % replacement.length;
      if (target.missing !== undefined) {
        target.missing[destination] = isMissing(replacement, source) ? 1 : 0;
      }
      switch (target.type) {
        case "logical":
          if (replacement.type === "logical") {
            target.values[destination] = replacement.values[source] ?? 0;
          }
          break;
        case "integer":
          if (replacement.type === "integer") {
            target.values[destination] = replacement.values[source] ?? 0;
          }
          break;
        case "double":
          if (replacement.type === "double") {
            target.values[destination] = replacement.values[source] ?? 0;
          }
          break;
        case "raw":
          if (replacement.type === "raw") {
            target.values[destination] = replacement.values[source] ?? 0;
          }
          break;
        case "complex":
          if (replacement.type === "complex") {
            target.real[destination] = replacement.real[source] ?? 0;
            target.imaginary[destination] = replacement.imaginary[source] ?? 0;
          }
          break;
      }
      context.checkpoint();
    }
    return target;
  }
  const missing = new Uint8Array(resultLength);
  for (let index = 0; index < target.length; index += 1) {
    if (isMissing(target, index)) missing[index] = 1;
  }
  if (resultLength > target.length) missing.fill(1, target.length);
  context.allocate(resultLength);

  let output: AtomicVector;
  if (type === "character") {
    const format = context.characterFormat();
    const text = (vector: AtomicVector, index: number): string =>
      isMissing(vector, index) ? "" : atomicText(vector, index, format);
    const bytes = (vector: AtomicVector, index: number, value: string): Uint8Array =>
      vector.type === "character"
        ? characterBytesAt(vector, index)
        : characterBytesFromValue(value);
    const values = Array.from({ length: resultLength }, (_, index) =>
      index < target.length ? text(target, index) : "",
    );
    const encodings = Array.from({ length: resultLength }, (_, index) =>
      atomicCharacterEncoding(target, index),
    );
    const byteValues = Array.from({ length: resultLength }, (_, index) =>
      bytes(target, index, values[index]!),
    );
    for (let index = 0; index < selected.length; index += 1) {
      const destination = selected[index] ?? 0;
      const source = index % replacement.length;
      missing[destination] = isMissing(replacement, source) ? 1 : 0;
      const value = text(replacement, source);
      values[destination] = value;
      encodings[destination] = atomicCharacterEncoding(replacement, source);
      byteValues[destination] = bytes(replacement, source, value);
      context.checkpoint();
    }
    output = characterVector(values, compactMask(missing), encodings, byteValues);
  } else if (type === "complex") {
    const values = Array.from({ length: resultLength }, (_, index) => atomicComplex(target, index));
    for (let index = 0; index < selected.length; index += 1) {
      const destination = selected[index] ?? 0;
      const source = index % replacement.length;
      missing[destination] = isMissing(replacement, source) ? 1 : 0;
      values[destination] = atomicComplex(replacement, source);
      context.checkpoint();
    }
    output = complexVector(
      values.map((value) => value.real),
      values.map((value) => value.imaginary),
      compactMask(missing),
    );
  } else if (type === "raw") {
    const values = Uint8Array.from({ length: resultLength }, (_, index) =>
      atomicNumber(target, index),
    );
    for (let index = 0; index < selected.length; index += 1) {
      const destination = selected[index] ?? 0;
      const source = index % replacement.length;
      values[destination] = atomicNumber(replacement, source);
      context.checkpoint();
    }
    output = rawVector(values);
  } else if (type === "double") {
    const values = Float64Array.from({ length: resultLength }, (_, index) =>
      atomicNumber(target, index),
    );
    for (let index = 0; index < selected.length; index += 1) {
      const destination = selected[index] ?? 0;
      const source = index % replacement.length;
      missing[destination] = isMissing(replacement, source) ? 1 : 0;
      values[destination] = atomicNumber(replacement, source);
      context.checkpoint();
    }
    output = doubleVector(values, compactMask(missing));
  } else if (type === "integer") {
    const values = Int32Array.from({ length: resultLength }, (_, index) =>
      atomicNumber(target, index),
    );
    for (let index = 0; index < selected.length; index += 1) {
      const destination = selected[index] ?? 0;
      const source = index % replacement.length;
      missing[destination] = isMissing(replacement, source) ? 1 : 0;
      values[destination] = atomicNumber(replacement, source);
      context.checkpoint();
    }
    output = integerVector(values, compactMask(missing));
  } else {
    const values = Uint8Array.from({ length: resultLength }, (_, index) =>
      atomicNumber(target, index) === 0 ? 0 : 1,
    );
    for (let index = 0; index < selected.length; index += 1) {
      const destination = selected[index] ?? 0;
      const source = index % replacement.length;
      missing[destination] = isMissing(replacement, source) ? 1 : 0;
      values[destination] = atomicNumber(replacement, source) === 0 ? 0 : 1;
      context.checkpoint();
    }
    output = logicalVector(values, compactMask(missing));
  }
  const attributed = { ...output, attributes: replacementAttributes(target, resultLength, names) };
  return target.s4 === true ? { ...attributed, s4: true } : attributed;
}

function isFactorVector(target: IndexableValue): target is RIntegerVector {
  return target.type === "integer" && target.attributes.size > 0 && isFactor(target);
}

/** Whether a value assigned into this target is matched to factor levels by its class. */
export function matchesLevelsByClass(target: RValue, value: RValue): target is RIntegerVector {
  return (
    target.type === "integer" &&
    isFactorVector(target) &&
    isVector(value) &&
    value.attributes.has("class") &&
    !isFactor(value)
  );
}

/**
 * Replace a classed value assigned into a factor by the levels that match() finds for it. The
 * class decides how it compares with text, and is.na() which elements have no level to report.
 */
export async function matchClassedLevels(
  target: RIntegerVector,
  value: RValue,
  context: OperatorContext,
  call: (name: "match" | "is.na", arguments_: readonly RValue[]) => Promise<RValue>,
): Promise<RValue> {
  const levels = factorLevelVector(target);
  const codes = await call("match", [value, levels]);
  if (codes.type !== "integer") throw new Error("match() must return integer positions.");
  if (codes.missing !== undefined) {
    const absent = await call("is.na", [value]);
    if (
      Array.from(codes.values).some(
        (_, index) =>
          isMissing(codes, index) &&
          (absent.type !== "logical" || absent.values[index % absent.length] !== 1),
      )
    )
      context.warn({ code: "NRW1009", message: "invalid factor level, NA generated" });
  }
  return {
    ...codes,
    attributes: new Map<string, RValue>([
      ["levels", levels],
      ["class", characterVector(["factor"])],
    ]),
  };
}

/** `[` on a factor with drop=TRUE: the selected codes, with only the levels that they use. */
export function dropFactorLevels(
  target: RIntegerVector,
  selected: RVector,
  context: OperatorContext,
): RIntegerVector {
  if (selected.type !== "integer") throw new Error("A factor subset must hold integer codes.");
  context.allocate(selected.length);
  context.checkpoint();
  const levels = factorLevels(target);
  // A missing code belongs to the NA level where there is one.
  const absent = levels.indexOf(undefined) + 1;
  const codes = Array.from({ length: selected.length }, (_, index) =>
    isMissing(selected, index) ? absent : (selected.values[index] ?? 0),
  );
  const used = new Set(codes);
  const kept = levels.flatMap((_, position) => (used.has(position + 1) ? [position + 1] : []));
  const renumbered = new Map(kept.map((code, position) => [code, position + 1]));
  const output = factorValue(
    codes.map((code) => renumbered.get(code) ?? 0),
    kept.map((code) => levels[code - 1]),
    compactMask(Uint8Array.from(codes, (code) => (renumbered.has(code) ? 0 : 1))),
    vectorClasses(target)?.includes("ordered") === true,
  );
  const names = selected.attributes.get("names");
  return names === undefined
    ? output
    : { ...output, attributes: new Map([["names", names], ...output.attributes]) };
}

/** A factor turns the whole value into its own codes first, then stores them as integers. */
function replaceFactor(
  target: RIntegerVector,
  replacement: RValue,
  context: OperatorContext,
  assign: (codes: RIntegerVector, value: RIntegerVector) => ReplacedValue,
): RIntegerVector {
  const value = factorCodes(target, replacement, context);
  const attributes = new Map(target.attributes);
  const classes = attributes.get("class")!;
  attributes.delete("class");
  const codes = { ...target, attributes };
  // Storing one value counts its own steps, and several were counted when they became codes.
  const output =
    value.length > 1 ? context.withoutSteps(() => assign(codes, value)) : assign(codes, value);
  if (output === codes) return target;
  return {
    ...(output as RIntegerVector),
    attributes: new Map([...output.attributes, ["class", classes]]),
  };
}

function factorCodes(
  target: RIntegerVector,
  value: RValue,
  context: OperatorContext,
): RIntegerVector {
  const items = value.type === "expression" ? languageParts(value, context)!.values : value;
  if (items.type !== "null" && !isAtomic(items) && items.type !== "list")
    throw new RTypeMismatchError("NRT3129", "'match' requires vector arguments");
  if (value.type === "expression")
    context.warn({
      code: "NRW1009",
      message: "is.na() applied to non-(list or vector) of type 'expression'",
    });
  if (items.type === "null") return integerVector([]);
  const format = context.characterFormat();
  const levels = factorLevels(target);
  const codes = new Int32Array(items.length);
  const missing = new Uint8Array(items.length);
  let invalidLevel = false;
  context.allocate(items.length);
  for (let index = 0; index < items.length; index += 1) {
    if (items.length > 1) context.checkpoint();
    // A list holds its missing values in elements of length one.
    const [source, position] =
      items.type === "list" ? [items.values[index] ?? R_NULL, 0] : [items, index];
    const single = isAtomic(source) && (items.type !== "list" || source.length === 1);
    const absent = single && isMissing(source, position);
    const label =
      items.type === "list"
        ? listElementText(source)
        : absent
          ? undefined
          : isFactor(items)
            ? factorLabelAt(items, index)
            : atomicText(items, index, format);
    const level = levels.indexOf(label);
    if (level >= 0) codes[index] = level + 1;
    else {
      missing[index] = 1;
      // NaN counts as missing here, unless a level has its text.
      const nan = single && source.type === "double" && Number.isNaN(source.values[position]);
      if (label !== undefined && !absent && !nan) invalidLevel = true;
    }
  }
  if (invalidLevel)
    context.warn({ code: "NRW1009", message: "invalid factor level, NA generated" });
  return integerVector(codes, compactMask(missing));
}

/** Text of one list element as as.character() gives it for a list, without session options. */
function listElementText(value: RValue): string | undefined {
  if (isAtomic(value) && value.length === 1) {
    if (!isMissing(value, 0)) return atomicText(value, 0);
    return value.type === "character" ? undefined : "NA";
  }
  if (value.type === "symbol") return value.name;
  const node = displayValueWithoutAttributes(value);
  return deparseAst(node.kind === "ConstantExpression" ? node.display : node);
}

function commonAtomicType(left: AtomicVector, right: AtomicVector): AtomicVector["type"] {
  return commonAtomicTypeName(left.type, right.type);
}

function commonAtomicTypeName(
  left: AtomicVector["type"],
  right: AtomicVector["type"],
): AtomicVector["type"] {
  if (left === "character" || right === "character") return "character";
  if (left === "complex" || right === "complex") return "complex";
  if (left === "double" || right === "double") return "double";
  if (left === "integer" || right === "integer") return "integer";
  if (left === "logical" || right === "logical") return "logical";
  if (left === "raw" || right === "raw") return "raw";
  return "logical";
}

function atomicNumber(value: AtomicVector, index: number): number {
  if (value.type === "complex") {
    throw new RTypeMismatchError(
      "NRT3138",
      "A complex value cannot be coerced to real implicitly.",
    );
  }
  return value.type === "character"
    ? Number(value.values[index] ?? "")
    : (value.values[index] ?? 0);
}

function atomicCharacterEncoding(value: AtomicVector, index: number): RCharacterEncoding {
  return value.type === "character" ? characterEncodingAt(value, index) : "unknown";
}

function atomicComplex(
  value: AtomicVector,
  index: number,
): { readonly real: number; readonly imaginary: number } {
  if (value.type === "complex") {
    return { real: value.real[index] ?? 0, imaginary: value.imaginary[index] ?? 0 };
  }
  return {
    real:
      value.type === "character" ? Number(value.values[index] ?? "") : (value.values[index] ?? 0),
    imaginary: 0,
  };
}

function listReplacementItem(replacement: RValue, index: number, context: OperatorContext): RValue {
  if (replacement.type === "list" || replacement.type === "pairlist") {
    return replacement.values[index] ?? R_NULL;
  }
  if (isAtomic(replacement)) return subsetAtomic(replacement, [index], undefined, context);
  return replacement;
}

function restoreReplacementMissingNames(
  output: ReplacedValue,
  selection: ReplacementSelection,
): ReplacedValue {
  if (
    selection.missingNames === undefined ||
    selection.missingNames.length === 0 ||
    output.length !== selection.resultLength
  )
    return output;
  const names = output.attributes.get("names");
  if (names?.type !== "character") return output;
  const missing =
    names.missing === undefined ? new Uint8Array(names.length) : Uint8Array.from(names.missing);
  for (const position of selection.missingNames) missing[position] = 1;
  return withAttribute(output, "names", { ...names, missing });
}

function replacementNames(
  target: IndexableValue,
  names: readonly string[],
  sourcePositions?: readonly number[],
): RCharacterVector {
  const source = target.attributes.get("names");
  if (source?.type !== "character") return characterVector(names);
  const positions = names.map((name, index) => {
    const position = sourcePositions?.[index] ?? index;
    if (position >= source.length) return undefined;
    // Explicit source positions preserve missing-name masks across deletion/extension.
    if (sourcePositions !== undefined) return position;
    const sourceName = isMissing(source, position) ? "" : (source.values[position] ?? "");
    return sourceName === name ? position : undefined;
  });
  return characterVector(
    names,
    positions.map((position) => (position !== undefined && isMissing(source, position) ? 1 : 0)),
    positions.map((position) =>
      position === undefined ? "unknown" : characterEncodingAt(source, position),
    ),
    positions.map((position, index) =>
      position === undefined
        ? characterBytesFromValue(names[index] ?? "")
        : characterBytesAt(source, position),
    ),
  );
}

function withReplacementNames<T extends RVector>(
  output: T,
  target: IndexableValue,
  names: readonly string[] | undefined,
): T {
  return names === undefined
    ? output
    : withAttribute(output, "names", replacementNames(target, names));
}

function replacementAttributes(
  target: IndexableValue,
  resultLength: number,
  names: readonly string[] | undefined,
  sourcePositions?: readonly number[],
): ReadonlyMap<string, RValue> {
  const attributes = new Map(target.attributes);
  if (target.type !== "pairlist" && resultLength !== target.length) {
    attributes.delete("dim");
    attributes.delete("dimnames");
  }
  if (names === undefined) attributes.delete("names");
  else attributes.set("names", replacementNames(target, names, sourcePositions));
  return attributes;
}

export function cloneList(
  target: RList,
  values: readonly RValue[],
  names: readonly string[] | undefined,
  sourcePositions?: readonly number[],
): RList {
  return cloneListLike(target, values, names, sourcePositions);
}

/** Row-indexed data-frame results order their attributes as names, row.names, then class. */
export function withClassAfterRowNames(value: RList): RList {
  const classes = value.attributes.get("class");
  if (classes === undefined) return value;
  const attributes = new Map(value.attributes);
  attributes.delete("class");
  attributes.set("class", classes);
  return { ...value, attributes };
}

function cloneListLike<T extends ListLike>(
  target: T,
  values: readonly RValue[],
  names: readonly string[] | undefined,
  sourcePositions?: readonly number[],
): T {
  const attributes = new Map(replacementAttributes(target, values.length, names, sourcePositions));
  return {
    ...target,
    values: Object.freeze([...values]),
    length: values.length,
    attributes,
  };
}

function incompatibleReplacement(target: RValue, replacement: RValue): RTypeMismatchError {
  return new RTypeMismatchError(
    "NRT3129",
    `incompatible types (from ${storageTypeName(target)} to ${storageTypeName(replacement)}) in subassignment type fix`,
  );
}

function replacementLengthWarning(context: OperatorContext): void {
  context.warn({
    code: "NRW1001",
    message: "number of items to replace is not a multiple of replacement length",
  });
}

function withExactNames<T extends AtomicVector>(value: T, names: readonly string[]): T {
  const attributes = new Map(value.attributes);
  attributes.set("names", characterVector(names));
  return { ...value, attributes };
}

export function compactMask(mask: Uint8Array): Uint8Array | undefined {
  return mask.some((item) => item === 1) ? mask : undefined;
}

/** GNU R's error for subsetting a value that has no elements, named by its typeof(). */
export function notSubsettableMessage(value: RValue): string {
  return `object of type '${storageTypeName(value)}' is not subsettable`;
}

export function storageTypeName(value: RValue): string {
  if (value.type === "builtin")
    return value.definition.formals !== undefined
      ? "closure"
      : value.definition.kind === "special"
        ? "special"
        : "builtin";
  if (value.type === "formula") return "language";
  return value.type === "null" ? "NULL" : value.type;
}
