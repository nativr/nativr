import type { AstNode } from "@nativr/ast";

import { REvaluationError, RTypeMismatchError, RUnsupportedFeatureError } from "./errors.js";
import { makeUniqueNames } from "./unique-names.js";
import { languageEntries } from "./language.js";
import {
  characterBytesAt,
  characterBytesFromValue,
  characterEncodingAt,
  characterVector,
  complexVector,
  dataFrameRowCount,
  dataFrameRowNames,
  dataFrameValue,
  doubleVector,
  expressionValue,
  factorLabelAt,
  factorLevels,
  hasAutomaticRowSequence,
  integerVector,
  isAtomic,
  isDataFrame,
  isFactor,
  isMissing,
  isVector,
  listValue,
  logicalVector,
  missingValue,
  R_NULL,
  rawVector,
  registerVectorStorageCapacity,
  vectorClasses,
  vectorDimensions,
  vectorNames,
  vectorStorageCapacity,
  withAttribute,
  withClasses,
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
  RPairlist,
  RRawVector,
  RValue,
  RVector,
} from "./values.js";

type AtomicVector =
  RLogicalVector | RIntegerVector | RDoubleVector | RComplexVector | RRawVector | RCharacterVector;
type ListLike = RList | RPairlist;
type IndexableValue = RVector | RPairlist;
type SelectedIndex = number | undefined;

const MISSING_REPLACEMENT_SUBSCRIPT = "NAs are not allowed in subscripted assignments";
interface ArrayDimensionNames {
  readonly axes: readonly (readonly string[] | undefined)[];
  readonly value: RList;
}
interface CoordinateSelection {
  readonly positions: readonly SelectedIndex[];
  readonly hasMissing: boolean;
  readonly skippedRows: number;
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

function preserveSubsetAttributes<T extends RVector>(source: RVector, output: T): T {
  const attributes = new Map(output.attributes);
  // A single subscript on a data frame selects columns, leaving its row index intact.
  const frame = isDataFrame(source);
  const retained = frame
    ? ["row.names", "class"]
    : isFactor(source)
      ? ["levels", "class"]
      : ["class", "levels", "row.names"];
  for (const name of retained) {
    const value = source.attributes.get(name);
    if (value !== undefined) attributes.set(name, value);
  }
  if (frame) return { ...output, attributes, automaticRowNames: source.automaticRowNames ?? false };
  return attributes.size === output.attributes.size &&
    [...attributes].every(([name, value]) => output.attributes.get(name) === value)
    ? output
    : { ...output, attributes };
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
  const listLike = target.type === "list" || target.type === "pairlist";
  if (isDataFrame(target)) {
    if (indices.length !== 2) {
      throw new RTypeMismatchError("NRT3310", "A data frame requires two subscripts.");
    }
    return subsetDataFrame(target, indices[0], indices[1], drop, context);
  }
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
  const targetDimensions = isDataFrame(target) ? [0, 0] : vectorDimensions(target);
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
  const positions = coordinateMatrixSelection(target, index, context).positions;
  context.allocate(positions.length);
  const dataFrameTarget: RList | undefined =
    target.type === "list" && isDataFrame(target) ? target : undefined;
  if (dataFrameTarget !== undefined) {
    return subsetDataFrameCoordinates(dataFrameTarget, positions, context);
  }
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
): RVector {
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
  target: RVector,
  indices: readonly (RValue | undefined)[],
  replacement: RValue,
  context: OperatorContext,
  elementReplacement?: boolean,
): RVector;
export function replaceDimensions(
  target: IndexableValue,
  indices: readonly (RValue | undefined)[],
  replacement: RValue,
  context: OperatorContext,
  elementReplacement?: boolean,
): IndexableValue;
export function replaceDimensions(
  target: IndexableValue,
  indices: readonly (RValue | undefined)[],
  replacement: RValue,
  context: OperatorContext,
  elementReplacement = false,
): IndexableValue {
  if (target.type === "list" && Boolean(isDataFrame(target))) {
    if (indices.length !== 2) {
      throw new RTypeMismatchError("NRT3311", "A data frame requires two replacement subscripts.");
    }
    // `[<-.data.frame` and `[[<-.data.frame` restore the class last, after row names.
    const output = replaceDataFrameSubset(
      target,
      indices[0],
      indices[1],
      replacement,
      context,
      elementReplacement,
    );
    return output.type === "list" ? dataFrameReplacementResult(output) : output;
  }
  if (elementReplacement && indices.length > 1) {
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
    if (replacement.type === "null" || ("length" in replacement && replacement.length === 0))
      throw new REvaluationError("NRE2213", "replacement has length zero");
    if ("length" in replacement && replacement.length > 1)
      throw new REvaluationError("NRE2204", "more elements supplied than there are to replace");
    return replaceVectorSubset(
      target,
      integerVector([position + 1]),
      replacement.type === "list" ? listValue([replacement]) : replacement,
      context,
    );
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
  const updated = replaceVectorSubset(target, positionSubscript(positions), replacement, context);
  if (updated.type === "pairlist") {
    throw new RTypeMismatchError("NRT3315", "Matrix replacement produced an invalid pairlist.");
  }
  return updated;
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

/** Address resolved zero-based positions, keeping missing ones as NA. */
function positionSubscript(positions: readonly SelectedIndex[]): RIntegerVector {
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
): RVector {
  const selection = coordinateMatrixSelection(target, index, context);
  if (isDataFrame(target)) {
    return replaceDataFrameCoordinates(target, index, replacement, selection, context);
  }
  const updated = replaceVectorSubset(
    target,
    positionSubscript(selection.positions),
    replacement,
    context,
  );
  if (updated.type === "pairlist") {
    throw new RTypeMismatchError(
      "NRT3315",
      "Coordinate-matrix replacement produced an invalid pairlist.",
    );
  }
  return updated;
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
      if (current.type === "language") {
        current = extractVectorElement(languageEntries(current), subscript, context, exact);
        continue;
      }
      if (
        current.type !== "list" &&
        current.type !== "pairlist" &&
        !(offset === index.length - 1 && isAtomic(current))
      ) {
        throw new RTypeMismatchError(
          "NRT3312",
          "Recursive [[ extraction reached a non-vector value before the final subscript.",
        );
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
    throw new REvaluationError("NRE2202", "Subscript is out of bounds.");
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
): IndexableValue {
  // [<- turns a pairlist into an ordinary undimensioned list before index resolution.
  // Matrix subscripts then act as a flat vector, including zero-length selections.
  if (target.type === "pairlist") {
    const attributes = new Map(target.attributes);
    attributes.delete("dim");
    attributes.delete("dimnames");
    target = { type: "list", values: target.values, length: target.length, attributes };
  }
  if (target.type === "list" && isDataFrame(target))
    return replaceDataFrameColumns(target, index, replacement, context);
  if (isVector(target) && vectorDimensions(target)?.length === 1)
    return replaceOneDimensional(target, (vector) =>
      replaceVectorSubset(vector, index, replacement, context),
    );
  const selection = resolveReplacementSelection(target, index);
  const output = replaceVectorSubsetResolved(target, replacement, context, selection, mutateOwned);
  return restoreReplacementMissingNames(output, selection);
}

function hasDateTimeClass(value: RValue): boolean {
  const classes = "attributes" in value ? value.attributes.get("class") : undefined;
  return (
    classes?.type === "character" &&
    classes.values.some((name) => name === "Date" || name === "POSIXct")
  );
}

function replaceVectorSubsetResolved(
  target: IndexableValue,
  replacement: RValue,
  context: OperatorContext,
  selection: ReplacementSelection,
  mutateOwned = false,
): IndexableValue {
  // NULL deletes list elements but supplies no atomic ones.
  const replacementLength =
    replacement.type === "null" && isAtomic(target) ? 0 : valueReplacementLength(replacement);
  if (replacementLength > 1 && selection.positions.some((position) => position === undefined)) {
    throw new REvaluationError("NRE2212", MISSING_REPLACEMENT_SUBSCRIPT);
  }
  const selected = selection.positions.flatMap((position) =>
    position === undefined ? [] : [position],
  );
  if (selection.positions.length > 0 && replacementLength === 0) {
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
  if (selected.length === 0) {
    if (
      isAtomic(target) &&
      !isVector(replacement) &&
      replacement.type !== "null" &&
      replacement.type !== "expression"
    )
      throw incompatibleReplacement(target, replacement);
    if (selection.resultLength === target.length) {
      if (
        isAtomic(target) &&
        !isFactor(target) &&
        replacement.type === "list" &&
        (replacement.length > 0 || (target.length > 0 && !hasDateTimeClass(target)))
      ) {
        // The storage type changes even when no element does. A zero-length value changes nothing
        // in an empty vector, and the date-time methods convert it to their own type first.
        context.allocate(target.length);
        return withReplacementNames(
          listValue(
            Array.from({ length: target.length }, (_, position) =>
              subsetAtomic(target, [position], undefined, context),
            ),
          ),
          target,
          selection.names,
        );
      }
      if (
        isAtomic(target) &&
        isAtomic(replacement) &&
        !(target.type === "integer" && isFactor(target))
      ) {
        return replaceAtomic(
          target,
          [],
          replacement,
          selection.resultLength,
          selection.names,
          context,
        );
      }
      return target;
    }
    if (target.type === "list" || target.type === "pairlist") {
      const values = Array.from(
        { length: selection.resultLength },
        (_, position) => target.values[position] ?? R_NULL,
      );
      context.allocate(values.length);
      return cloneAsList(target, values, selection.names);
    }
    const atomicReplacement = isAtomic(replacement) ? replacement : target;
    if (target.type === "integer" && isFactor(target)) {
      return replaceFactor(
        target,
        [],
        atomicReplacement,
        selection.resultLength,
        selection.names,
        context,
      );
    }
    return replaceAtomic(
      target,
      [],
      atomicReplacement,
      selection.resultLength,
      selection.names,
      context,
    );
  }
  if (target.type === "list" || target.type === "pairlist") {
    if (replacement.type === "null") {
      const removed = new Set(selected);
      const extendedValues = Array.from(
        { length: selection.resultLength },
        (_, position) => target.values[position] ?? R_NULL,
      );
      const values = extendedValues.filter((_, position) => !removed.has(position));
      const existingNames = vectorNames(target) === undefined ? undefined : selection.names;
      const names =
        existingNames === undefined
          ? undefined
          : existingNames.filter((_, position) => !removed.has(position));
      context.allocate(values.length);
      return cloneAsList(
        target,
        values,
        names,
        Array.from({ length: selection.resultLength }, (_, position) => position).filter(
          (position) => !removed.has(position),
        ),
      );
    }
    const values = Array.from(
      { length: selection.resultLength },
      (_, position) => target.values[position] ?? R_NULL,
    );
    if (selected.length % replacementLength !== 0) replacementLengthWarning(context);
    for (let offset = 0; offset < selected.length; offset += 1) {
      const position = selected[offset] ?? 0;
      values[position] = listReplacementItem(replacement, offset % replacementLength, context);
      context.checkpoint();
    }
    context.allocate(values.length);
    return cloneAsList(target, values, selection.names);
  }
  if (!isFactor(target) && (replacement.type === "list" || replacement.type === "pairlist")) {
    if (selected.length % replacement.length !== 0) replacementLengthWarning(context);
    const values: RValue[] = Array.from({ length: selection.resultLength }, (_, position) =>
      position < target.length ? subsetAtomic(target, [position], undefined, context) : R_NULL,
    );
    for (let offset = 0; offset < selected.length; offset += 1) {
      values[selected[offset] ?? 0] = replacement.values[offset % replacement.length] ?? R_NULL;
      context.checkpoint();
    }
    context.allocate(values.length);
    return withReplacementNames(listValue(values), target, selection.names);
  }
  if (!isAtomic(replacement)) throw incompatibleReplacement(target, replacement);
  if (selected.length % replacement.length !== 0) replacementLengthWarning(context);
  const factorTarget: RIntegerVector | undefined =
    target.type === "integer" && isFactor(target) ? target : undefined;
  if (factorTarget !== undefined) {
    return replaceFactor(
      factorTarget,
      selected,
      replacement,
      selection.resultLength,
      selection.names,
      context,
    );
  }
  return replaceAtomic(
    target,
    selected,
    replacement,
    selection.resultLength,
    selection.names,
    context,
    mutateOwned,
  );
}

/** Replace one exact `[[` element. */
export function replaceVectorElement(
  target: IndexableValue,
  index: RValue,
  replacement: RValue,
  context: OperatorContext,
  mutateOwned = false,
): IndexableValue {
  if (isVector(target) && !isDataFrame(target) && vectorDimensions(target)?.length === 1)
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
  if (target.type === "list" && isDataFrame(target))
    return replaceDataFrameColumns(target, index, replacement, context, true);
  const selection = resolveElementReplacement(target, index);
  const output = replaceVectorElementResolved(target, replacement, context, selection, mutateOwned);
  return restoreReplacementMissingNames(output, selection);
}

/**
 * One subscript addresses a one-dimensional array as a vector named by its dimnames, so it can
 * extend or delete. The shape survives only while the length and storage kind do.
 */
function replaceOneDimensional(
  target: RVector,
  replace: (vector: RVector) => IndexableValue,
): IndexableValue {
  const attributes = new Map(target.attributes);
  attributes.delete("dim");
  attributes.delete("dimnames");
  const dimNames = target.attributes.get("dimnames");
  const names = dimNames?.type === "list" ? dimNames.values[0] : undefined;
  if (names?.type === "character") attributes.set("names", names);
  const updated = replace({ ...target, attributes });
  return updated.length === target.length && (updated.type === "list") === (target.type === "list")
    ? { ...updated, attributes: target.attributes }
    : updated;
}

function replaceVectorElementResolved(
  target: IndexableValue,
  replacement: RValue,
  context: OperatorContext,
  selection: ReplacementSelection,
  mutateOwned = false,
): IndexableValue {
  const position = selection.positions[0] ?? 0;
  if (target.type === "list" || target.type === "pairlist") {
    if (replacement.type === "null") {
      if (position >= target.length) return target;
      const values = target.values.filter((_, index_) => index_ !== position);
      const existingNames = selection.names;
      const names =
        existingNames === undefined
          ? undefined
          : existingNames.filter((_, index_) => index_ !== position);
      context.allocate(values.length);
      return cloneListLike(
        target,
        values,
        names,
        Array.from({ length: target.length }, (_, index) => index).filter(
          (index) => index !== position,
        ),
      );
    }
    const values = Array.from(
      { length: selection.resultLength },
      (_, offset) => target.values[offset] ?? R_NULL,
    );
    values[position] = replacement;
    context.allocate(values.length);
    return cloneListLike(target, values, selection.names);
  }
  if (replacement.type === "null" || ("length" in replacement && replacement.length === 0))
    throw new REvaluationError("NRE2213", "replacement has length zero");
  if ("length" in replacement && replacement.length > 1)
    throw new REvaluationError("NRE2204", "more elements supplied than there are to replace");
  if (replacement.type === "list") {
    const names = target.attributes.get("names");
    const elements = listValue(
      Array.from({ length: target.length }, (_, offset) =>
        subsetAtomic(target, [offset], undefined, context),
      ),
    );
    context.allocate(target.length);
    return replaceVectorElementResolved(
      names === undefined ? elements : withAttribute(elements, "names", names),
      replacement,
      context,
      selection,
    );
  }
  if (!isAtomic(replacement) || replacement.length !== 1) {
    throw new RTypeMismatchError("NRT3130", incompatibleReplacement(target, replacement).message);
  }
  const factorTarget: RIntegerVector | undefined =
    target.type === "integer" && isFactor(target) ? target : undefined;
  if (factorTarget !== undefined) {
    return replaceFactor(
      factorTarget,
      [position],
      replacement,
      selection.resultLength,
      selection.names,
      context,
    );
  }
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
  const value =
    target.type === "list" && isDataFrame(target)
      ? normalizeDataFrameColumn(target, replacement, context)
      : replacement;
  if (position < 0) {
    names.push(name ?? "");
    values.push(value);
  } else {
    values[position] = value;
  }
  context.allocate(values.length);
  const output = cloneMemberListLike(target, values, names);
  // `$<-.data.frame` restores the class last, after row names.
  return output.type === "list" && isDataFrame(target)
    ? dataFrameReplacementResult(output)
    : output;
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

function resolveSubsetIndices(target: IndexableValue, index: RValue | undefined): SelectedIndex[] {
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

function resolveElementReplacement(target: IndexableValue, index: RValue): ReplacementSelection {
  if (index.type === "character") {
    if (index.length !== 1) {
      throw new REvaluationError("NRE2204", "[[ requires one non-missing subscript.");
    }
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
  if (index.type !== "integer" && index.type !== "double" && index.type !== "logical") {
    throw new RTypeMismatchError(
      "NRT3303",
      "[[ requires a numeric, logical, or character subscript.",
    );
  }
  if (index.length !== 1 || isMissing(index, 0)) {
    throw new REvaluationError("NRE2204", "[[ requires one non-missing subscript.");
  }
  const source = index.values[0] ?? 0;
  if (!Number.isFinite(source) || Math.trunc(source) < 1) {
    throw new REvaluationError("NRE2205", "[[ requires a positive integer subscript.");
  }
  const position = Math.trunc(source) - 1;
  const resultLength = Math.max(target.length, position + 1);
  return {
    positions: [position],
    resultLength,
    ...extendNames(vectorNames(target), resultLength),
  };
}

function replacementNumericPositions(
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
    throw new REvaluationError("NRE2201", "Only zeros may be mixed with negative subscripts.");
  }
  if (hasNegative) {
    if (values.some((value) => value === undefined)) {
      throw new REvaluationError(
        "NRE2203",
        "Missing values cannot be mixed with negative subscripts.",
      );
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
): CoordinateSelection {
  const dataFrame = isDataFrame(target);
  const dimensions = dataFrame
    ? [dataFrameRowCount(target), target.length]
    : vectorDimensions(target);
  const indexDimensions =
    isVector(index) || index.type === "pairlist" ? vectorDimensions(index) : undefined;
  if (
    dimensions === undefined ||
    indexDimensions?.length !== 2 ||
    indexDimensions[1] !== dimensions.length
  ) {
    throw new RTypeMismatchError(
      "NRT3316",
      "A coordinate matrix must have one column per array dimension.",
    );
  }
  if (index.type !== "integer" && index.type !== "double" && index.type !== "character") {
    throw new RTypeMismatchError("NRT3316", "A coordinate matrix must be numeric or character.");
  }

  const rows = indexDimensions[0] ?? 0;
  const dimNames = dataFrame
    ? {
        axes: [dataFrameRowNames(target, context).values, vectorNames(target)],
      }
    : arrayDimensionNames(target, dimensions);
  const positions: SelectedIndex[] = [];
  let outsideIntegerRange = false;
  let hasMissing = false;
  let skippedRows = 0;
  for (let row = 0; row < rows; row += 1) {
    let offset = 0;
    let stride = 1;
    let missing = false;
    let skipped = false;
    for (let axis = 0; axis < dimensions.length; axis += 1) {
      const source = row + axis * rows;
      if (isMissing(index, source)) {
        missing = true;
        hasMissing = true;
        stride *= dimensions[axis] ?? 0;
        continue;
      }
      if (index.type === "character") {
        const names = dimNames?.axes[axis];
        const name = index.values[source] ?? "";
        const coordinate = names?.indexOf(name) ?? -1;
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
          "Negative values are not allowed in a coordinate-matrix subscript.",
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
    if (skipped) skippedRows += 1;
    else positions.push(missing ? undefined : offset);
    context.checkpoint();
  }
  if (outsideIntegerRange) {
    context.warn({
      code: "NRW1007",
      message: "NAs introduced by coercion to integer range",
    });
  }
  return { positions, hasMissing, skippedRows };
}

function subsetDataFrameCoordinates(
  target: Extract<RVector, { readonly type: "list" }>,
  positions: readonly SelectedIndex[],
  context: OperatorContext,
): AtomicVector {
  const columns = target.values.map((column) => {
    if (!isAtomic(column)) {
      throw new RTypeMismatchError("NRT3313", "The data-frame column is malformed.");
    }
    return column;
  });
  let type: AtomicVector["type"] = columns[0]?.type ?? "logical";
  for (const column of columns) {
    type = commonAtomicTypeName(type, isFactor(column) ? "character" : column.type);
  }
  const rows = dataFrameRowCount(target);
  const cells = positions.map((position) => {
    if (position === undefined) return undefined;
    const column = columns[Math.floor(position / rows)];
    return column === undefined ? undefined : { column, row: position % rows };
  });
  const missing = Uint8Array.from(cells, (cell) =>
    cell === undefined ||
    isMissing(cell.column, cell.row) ||
    (type === "character" &&
      isFactor(cell.column) &&
      factorLabelAt(cell.column, cell.row) === undefined)
      ? 1
      : 0,
  );
  for (let offset = 0; offset < cells.length; offset += 1) context.checkpoint();
  const mask = compactMask(missing);
  switch (type) {
    case "logical":
      return logicalVector(
        cells.map((cell) => (cell === undefined ? 0 : atomicNumber(cell.column, cell.row))),
        mask,
      );
    case "integer":
      return integerVector(
        cells.map((cell) => (cell === undefined ? 0 : atomicNumber(cell.column, cell.row))),
        mask,
      );
    case "double":
      return doubleVector(
        cells.map((cell) => (cell === undefined ? 0 : atomicNumber(cell.column, cell.row))),
        mask,
      );
    case "complex":
      return complexVector(
        cells.map((cell) => (cell === undefined ? 0 : atomicComplex(cell.column, cell.row).real)),
        cells.map((cell) =>
          cell === undefined ? 0 : atomicComplex(cell.column, cell.row).imaginary,
        ),
        mask,
      );
    case "raw":
      return rawVector(
        cells.map((cell) => (cell === undefined ? 0 : atomicNumber(cell.column, cell.row))),
      );
    case "character":
      return characterVector(
        cells.map((cell) => {
          if (cell === undefined) return "";
          if (isFactor(cell.column)) {
            return factorLevels(cell.column)[(cell.column.values[cell.row] ?? 0) - 1] ?? "";
          }
          return atomicString(cell.column, cell.row);
        }),
        mask,
        cells.map((cell): RCharacterEncoding => {
          if (cell === undefined) return "unknown";
          if (cell.column.type === "character") {
            return characterEncodingAt(cell.column, cell.row);
          }
          if (isFactor(cell.column)) {
            const levels = cell.column.attributes.get("levels");
            const level = (cell.column.values[cell.row] ?? 0) - 1;
            return levels?.type === "character" ? characterEncodingAt(levels, level) : "unknown";
          }
          return "unknown";
        }),
        cells.map((cell) => {
          if (cell?.column.type === "character") {
            return characterBytesAt(cell.column, cell.row);
          }
          if (cell !== undefined && isFactor(cell.column)) {
            const levels = cell.column.attributes.get("levels");
            const level = (cell.column.values[cell.row] ?? 0) - 1;
            if (levels?.type === "character") return characterBytesAt(levels, level);
          }
          return characterBytesFromValue(
            cell === undefined ? "" : atomicString(cell.column, cell.row),
          );
        }),
      );
  }
}

function replaceDataFrameCoordinates(
  target: Extract<RVector, { readonly type: "list" }>,
  index: RValue,
  replacement: RValue,
  selection: CoordinateSelection,
  context: OperatorContext,
): RVector {
  if (index.type === "character") {
    throw new RTypeMismatchError(
      "NRT3317",
      "Character coordinate matrices are not supported in data-frame replacement.",
    );
  }
  if (selection.hasMissing || selection.skippedRows > 0) {
    throw new REvaluationError(
      "NRE2220",
      "Missing or zero coordinate rows cannot be used in data-frame replacement.",
    );
  }
  if (!isAtomic(replacement) || replacement.length === 0) {
    throw new RTypeMismatchError(
      "NRT3314",
      "Data-frame coordinate replacement requires a non-empty atomic value.",
    );
  }
  if (selection.positions.length % replacement.length !== 0) recyclingWarning(context);
  const rows = dataFrameRowCount(target);
  const values = [...target.values];
  for (let offset = 0; offset < selection.positions.length; offset += 1) {
    const position = selection.positions[offset] ?? 0;
    const columnPosition = Math.floor(position / rows);
    const column = values[columnPosition];
    if (column === undefined || !isVector(column)) {
      throw new RTypeMismatchError("NRT3313", "The data-frame column is malformed.");
    }
    const item = subsetAtomic(replacement, [offset % replacement.length], undefined, context);
    values[columnPosition] = replaceVectorSubset(
      column,
      integerVector([(position % rows) + 1]),
      item,
      context,
    );
  }
  return dataFrameReplacementResult(cloneList(target, values, vectorNames(target)));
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

function subsetDataFrame(
  target: Extract<RVector, { readonly type: "list" }>,
  rowIndex: RValue | undefined,
  columnIndex: RValue | undefined,
  drop: boolean,
  context: OperatorContext,
): RVector | RExpression {
  const rowNamesValue = target.attributes.get("row.names");
  const rowNames = dataFrameRowNames(target, context).values;
  const selectedRows = resolveDataFrameSubsetRows(
    dataFrameRowCount(target),
    rowIndex,
    rowNames,
    context,
  );
  const selectedColumns = resolveAxisIndices(target.length, columnIndex, vectorNames(target));
  if (selectedColumns.some((position) => position === undefined)) {
    throw new REvaluationError("NRE2202", "Data-frame column subscript is out of bounds.");
  }
  const columns = selectedColumns.map((position) => {
    const column = target.values[position ?? 0];
    if (column?.type === "expression") {
      return subsetExpressionRows(column, selectedRows, context);
    }
    if (column === undefined || !isVector(column)) {
      throw new RTypeMismatchError("NRT3313", "The data-frame column is malformed.");
    }
    const rowSubscript = integerVector(
      selectedRows.map((row) => (row === undefined ? Number.NaN : row + 1)),
      Uint8Array.from(selectedRows, (row) => (row === undefined ? 1 : 0)),
    );
    const dimensions = vectorDimensions(column);
    if (dimensions !== undefined) {
      const subset = subsetDimensions(
        column,
        [rowSubscript, ...Array.from({ length: dimensions.length - 1 }, () => undefined)],
        false,
        context,
      );
      return vectorClasses(column)?.includes("AsIs") ? withClasses(subset, ["AsIs"]) : subset;
    }
    return subsetVector(column, rowSubscript, context);
  });
  const classes = vectorClasses(target);
  if (drop && columns.length === 1 && !classes?.includes("tbl_df")) {
    return columns[0] ?? listValue([]);
  }
  const sourceNames = vectorNames(target) ?? [];
  const columnNames = selectedColumns.map((position) => sourceNames[position ?? 0] ?? "");
  const outputRowNames = selectedRows.map((position) =>
    position === undefined ? "NA" : (rowNames[position] ?? String(position + 1)),
  );
  const complete = selectedRows.every((position) => position !== undefined);
  const repair = !complete || hasDuplicateText(outputRowNames, context);
  const integerLabels =
    !repair && (rowNamesValue?.type === "integer" || hasAutomaticRowSequence(target, context));
  const automatic = rowIndex === undefined && target.automaticRowNames === true && integerLabels;
  let output = dataFrameValue(
    columns,
    columnNames,
    repair ? makeUniqueNames(characterVector(outputRowNames), ".", context).values : outputRowNames,
    automatic,
  );
  if (integerLabels && !automatic) {
    output = withAttribute(output, "row.names", integerVector(outputRowNames.map(Number)));
  }
  if (classes !== undefined) output = withClasses(output, classes);
  return rowIndex === undefined ? output : withClassAfterRowNames(output);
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

function hasDuplicateText(values: readonly string[], context: OperatorContext): boolean {
  context.allocate(values.length);
  const seen = new Set<string>();
  for (const value of values) {
    context.checkpoint();
    if (seen.has(value)) return true;
    seen.add(value);
  }
  return false;
}

/** Character row selectors use exact, then unique-prefix matching; ambiguity selects NA. */
function resolveDataFrameSubsetRows(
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

function subsetExpressionRows(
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

function replaceDataFrameColumns(
  target: Extract<RVector, { readonly type: "list" }>,
  index: RValue | undefined,
  replacement: RValue,
  context: OperatorContext,
  elementReplacement = false,
): RVector {
  if (index?.type === "character" && index.missing?.some((value) => value === 1))
    throw new REvaluationError(
      "NRE2212",
      "missing values are not allowed in subscripted assignments of data frames",
    );
  const selection = resolveReplacementSelection(target, index);
  if (selection.positions.some((position) => position === undefined)) {
    throw new REvaluationError("NRE2212", "Missing data-frame columns cannot be replaced.");
  }
  const selected = selection.positions as readonly number[];
  if (selected.length === 0) return target;
  const selectedNew = new Set(selected.filter((position) => position >= target.length));
  for (let position = target.length; position < selection.resultLength; position += 1) {
    if (!selectedNew.has(position)) {
      throw new REvaluationError(
        "NRE2221",
        "New data-frame columns cannot leave holes after existing columns.",
      );
    }
  }
  if (replacement.type === "null") {
    const removed = new Set(selected);
    const values = target.values.filter((_, position) => !removed.has(position));
    const sourceNames = vectorNames(target) ?? [];
    const names = sourceNames.filter((_, position) => !removed.has(position));
    context.allocate(values.length);
    return dataFrameReplacementResult(cloneList(target, values, names));
  }
  const replacementLength = valueReplacementLength(replacement);
  if (replacementLength === 0) {
    throw new REvaluationError("NRE2213", "Replacement has length zero.");
  }
  const names = [
    ...(selection.names ??
      Array.from({ length: selection.resultLength }, (_, position) =>
        position < target.length ? (vectorNames(target)?.[position] ?? "") : `V${position + 1}`,
      )),
  ];
  for (let position = target.length; position < names.length; position += 1) {
    if (names[position] === "") names[position] = `V${position + 1}`;
  }
  const values = Array.from(
    { length: selection.resultLength },
    (_, position) => target.values[position] ?? R_NULL,
  );
  for (let offset = 0; offset < selected.length; offset += 1) {
    const position = selected[offset] ?? 0;
    values[position] =
      elementReplacement && selected.length === 1
        ? normalizeDataFrameColumn(target, replacement, context)
        : dataFrameColumnReplacement(target, replacement, offset, selected.length, context);
    context.checkpoint();
  }
  context.allocate(values.length);
  return dataFrameReplacementResult(cloneList(target, values, names));
}

function dataFrameColumnReplacement(
  target: Extract<RVector, { readonly type: "list" }>,
  replacement: RValue,
  columnOffset: number,
  columnCount: number,
  context: OperatorContext,
): RValue {
  if (replacement.type === "list" || replacement.type === "pairlist") {
    if (replacement.length === 0) {
      throw new REvaluationError("NRE2213", "Replacement has length zero.");
    }
    return normalizeDataFrameColumn(
      target,
      replacement.values[columnOffset % replacement.length] ?? R_NULL,
      context,
    );
  }
  if (!isAtomic(replacement) || replacement.length === 0) {
    throw new RTypeMismatchError(
      "NRT3131",
      "Data-frame replacement requires atomic columns or a list of columns.",
    );
  }
  if (columnCount === 1) return normalizeDataFrameColumn(target, replacement, context);
  const rows = dataFrameRowCount(target);
  const cellCount = rows * columnCount;
  if (columnOffset === 0 && cellCount % replacement.length !== 0) recyclingWarning(context);
  const indices = integerVector(
    Array.from(
      { length: rows },
      (_, row) => ((columnOffset * rows + row) % replacement.length) + 1,
    ),
  );
  return normalizeDataFrameColumn(target, subsetVector(replacement, indices, context), context);
}

function replaceDataFrameSubset(
  target: Extract<RVector, { readonly type: "list" }>,
  rowIndex: RValue | undefined,
  columnIndex: RValue | undefined,
  replacement: RValue,
  context: OperatorContext,
  elementReplacement = false,
): RVector {
  // Missing row index assigns each replacement column as an object (preserve factor/class).
  if (rowIndex === undefined && !elementReplacement) {
    return replaceDataFrameColumns(target, columnIndex, replacement, context);
  }
  const existingRowNames = dataFrameRowNames(target, context).values;
  const rowSelection = resolveDataFrameRows(dataFrameRowCount(target), existingRowNames, rowIndex);
  const columnSelection = resolveReplacementSelection(target, columnIndex);
  if (
    rowSelection.positions.some((position) => position === undefined) ||
    columnSelection.positions.some((position) => position === undefined)
  ) {
    throw new REvaluationError("NRE2212", "Missing data-frame subscripts cannot be replaced.");
  }
  const selectedRows = rowSelection.positions as readonly number[];
  const selectedColumns = columnSelection.positions as readonly number[];
  if (!elementReplacement && selectedRows.length === 0) return target;
  if (!elementReplacement && selectedColumns.length === 0) return target;
  if (
    (!isAtomic(replacement) &&
      replacement.type !== "list" &&
      replacement.type !== "pairlist" &&
      replacement.type !== "null") ||
    valueReplacementLength(replacement) === 0
  ) {
    throw new RTypeMismatchError(
      "NRT3314",
      "Data-frame rectangular replacement requires a non-empty atomic or list value.",
    );
  }
  if (columnIndex?.type === "logical" && columnSelection.resultLength > target.length) {
    throw new REvaluationError("NRE2222", "Non-existent data-frame columns are not allowed.");
  }
  const selectedNewColumns = new Set(
    selectedColumns.filter((position) => position >= target.length),
  );
  for (let position = target.length; position < columnSelection.resultLength; position += 1) {
    if (!selectedNewColumns.has(position)) {
      throw new REvaluationError(
        "NRE2221",
        "New data-frame columns cannot leave holes after existing columns.",
      );
    }
  }
  const columnNames = [
    ...(columnSelection.names ??
      Array.from({ length: columnSelection.resultLength }, (_, position) =>
        position < target.length ? (vectorNames(target)?.[position] ?? "") : `V${position + 1}`,
      )),
  ];
  for (let position = target.length; position < columnNames.length; position += 1) {
    if (columnNames[position] === "") columnNames[position] = `V${position + 1}`;
  }
  if (elementReplacement) {
    if (selectedRows.length !== 1 || selectedColumns.length !== 1) {
      throw new REvaluationError(
        "NRE2204",
        "[[ replacement requires exactly one selected element.",
      );
    }
    if (
      (isAtomic(replacement) && replacement.length > 1) ||
      ((replacement.type === "list" || replacement.type === "pairlist") && replacement.length > 1)
    ) {
      throw new RTypeMismatchError("NRT3314", "more elements supplied than there are to replace");
    }
    const rowPosition = selectedRows[0] ?? 0;
    const columnPosition = selectedColumns[0] ?? 0;
    const existing = target.values[columnPosition];
    if (existing === undefined || columnPosition >= target.length) {
      throw new RUnsupportedFeatureError(
        "NRU6188",
        "[[ replacement of a new data-frame column is not implemented.",
      );
    }
    let column: RVector;
    if (isAtomic(existing)) {
      const extended = extendDataFrameColumn(existing, rowSelection.resultLength, context);
      if (replacement.type === "list" || replacement.type === "pairlist") {
        column = listValue(
          Array.from({ length: extended.length }, (_, index) =>
            extractVectorElement(extended, integerVector([index + 1]), context),
          ),
          vectorNames(extended),
        );
      } else {
        column = extended;
      }
    } else if (existing.type === "list") {
      column = existing;
    } else {
      throw new RTypeMismatchError("NRT3313", "The data-frame column is malformed.");
    }
    const updatedColumn =
      column.type === "list"
        ? replaceVectorElement(column, integerVector([rowPosition + 1]), replacement, context)
        : replaceVectorSubset(column, integerVector([rowPosition + 1]), replacement, context);
    const values = [...target.values];
    values[columnPosition] = updatedColumn;
    const output = cloneList(target, values, columnNames);
    const attributes = new Map(output.attributes);
    const storedRows = target.attributes.get("row.names");
    if (rowSelection.resultLength !== dataFrameRowCount(target) || storedRows === undefined) {
      attributes.set("row.names", characterVector(rowSelection.names ?? existingRowNames));
    }
    return { ...output, attributes };
  }
  const values: RValue[] = [];
  for (let position = 0; position < columnSelection.resultLength; position += 1) {
    const existing = target.values[position];
    if (existing === undefined) {
      values.push(R_NULL);
      continue;
    }
    if (!isAtomic(existing)) {
      throw new RTypeMismatchError("NRT3313", "The data-frame column is malformed.");
    }
    values.push(extendDataFrameColumn(existing, rowSelection.resultLength, context));
  }
  const cellCount = selectedRows.length * selectedColumns.length;
  const replacementLength = valueReplacementLength(replacement);
  if (isAtomic(replacement) && cellCount % replacementLength !== 0) recyclingWarning(context);
  if (
    (replacement.type === "list" || replacement.type === "pairlist") &&
    selectedColumns.length % replacement.length !== 0
  ) {
    recyclingWarning(context);
  }
  for (let columnOffset = 0; columnOffset < selectedColumns.length; columnOffset += 1) {
    const columnPosition = selectedColumns[columnOffset] ?? 0;
    const columnReplacement = dataFrameCellReplacement(
      replacement,
      columnOffset,
      selectedColumns.length,
      selectedRows.length,
      context,
    );
    let column = values[columnPosition];
    if (column === undefined || column.type === "null") {
      if (!isAtomic(columnReplacement)) {
        throw new RTypeMismatchError("NRT3313", "A new data-frame column must be atomic.");
      }
      column = subsetVector(columnReplacement, integerVector([]), context);
    }
    if (!isAtomic(column)) {
      throw new RTypeMismatchError("NRT3313", "The data-frame column is malformed.");
    }
    values[columnPosition] = replaceVectorSubset(
      column,
      integerVector(selectedRows.map((row) => row + 1)),
      columnReplacement,
      context,
    );
  }
  const output = cloneList(target, values, columnNames);
  const attributes = new Map(output.attributes);
  const storedRows = target.attributes.get("row.names");
  attributes.set(
    "row.names",
    storedRows?.type === "integer" && rowSelection.resultLength === dataFrameRowCount(target)
      ? storedRows
      : characterVector(rowSelection.names ?? existingRowNames),
  );
  return { ...output, attributes };
}

function resolveDataFrameRows(
  rowCount: number,
  rowNames: readonly string[],
  index: RValue | undefined,
): ReplacementSelection {
  if (index === undefined) {
    return {
      positions: Array.from({ length: rowCount }, (_, position) => position),
      resultLength: rowCount,
      names: rowNames,
    };
  }
  if (index.type === "logical") {
    if (index.length > rowCount) {
      throw new REvaluationError("NRE2222", "Non-existent data-frame rows are not allowed.");
    }
    const positions = resolveLogicalSubset(index, rowCount);
    if (positions.some((position) => position === undefined)) {
      throw new REvaluationError("NRE2212", "Missing data-frame rows cannot be replaced.");
    }
    return { positions, resultLength: rowCount, names: rowNames };
  }
  const axis = withNames(
    integerVector(Array.from({ length: rowCount }, (_, position) => position + 1)),
    rowNames,
  );
  const selection = resolveReplacementSelection(axis, index);
  if (selection.positions.some((position) => position === undefined)) {
    throw new REvaluationError("NRE2212", "Missing data-frame rows cannot be replaced.");
  }
  const names =
    index.type === "character"
      ? selection.names
      : Array.from(
          { length: selection.resultLength },
          (_, position) => rowNames[position] ?? String(position + 1),
        );
  return {
    positions: selection.positions,
    resultLength: selection.resultLength,
    ...(names === undefined ? {} : { names }),
  };
}

function extendDataFrameColumn(
  column: AtomicVector,
  rowCount: number,
  context: OperatorContext,
): AtomicVector {
  if (column.length >= rowCount) return column;
  const filler =
    column.type === "raw"
      ? rawVector([0])
      : missingValue(
          column.type === "complex" || column.type === "character"
            ? column.type
            : column.type === "double"
              ? "double"
              : column.type === "integer"
                ? "integer"
                : "logical",
        );
  const output = replaceVectorSubset(column, integerVector([rowCount]), filler, context);
  if (!isAtomic(output)) {
    throw new RTypeMismatchError("NRT3313", "The data-frame column extension is malformed.");
  }
  return output;
}

function dataFrameCellReplacement(
  replacement: RValue,
  columnOffset: number,
  columnCount: number,
  rowCount: number,
  context: OperatorContext,
): RValue {
  if (replacement.type === "list" || replacement.type === "pairlist") {
    const value = replacement.values[columnOffset % replacement.length] ?? R_NULL;
    if (!isAtomic(value) || value.length === 0) {
      throw new RTypeMismatchError(
        "NRT3314",
        "Data-frame list replacement entries must be non-empty atomic vectors.",
      );
    }
    if (rowCount % value.length !== 0) recyclingWarning(context);
    return value;
  }
  if (!isAtomic(replacement)) {
    throw new RTypeMismatchError("NRT3314", "Data-frame replacement must be atomic or a list.");
  }
  const indices = integerVector(
    Array.from(
      { length: rowCount },
      (_, row) => ((columnOffset * rowCount + row) % replacement.length) + 1,
    ),
  );
  return columnCount === 1 && replacement.length === rowCount
    ? replacement
    : subsetVector(replacement, indices, context);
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
    throw new REvaluationError("NRE2201", "Only zeros may be mixed with negative subscripts.");
  }
  if (hasNegative) {
    if (values.some((value) => value === undefined)) {
      throw new REvaluationError(
        "NRE2203",
        "Missing values cannot be mixed with negative subscripts.",
      );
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
  if (index.type !== "integer" && index.type !== "double" && index.type !== "logical") {
    throw new RTypeMismatchError(
      "NRT3303",
      "[[ requires a numeric, logical, or character subscript.",
    );
  }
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
  if (value < 1) {
    throw new REvaluationError("NRE2205", "[[ requires a positive integer subscript.");
  }
  return value - 1;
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

function subsetAtomic(
  target: AtomicVector,
  selected: readonly SelectedIndex[],
  names: readonly string[] | undefined,
  context: OperatorContext,
): AtomicVector {
  const missing = new Uint8Array(selected.length);
  for (let output = 0; output < selected.length; output += 1) {
    const source = selected[output];
    if (source === undefined || isMissing(target, source)) missing[output] = 1;
    context.checkpoint();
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
  return names === undefined ? value : withExactNames(value, names);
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
    const values = Array.from({ length: resultLength }, (_, index) => atomicString(target, index));
    const encodings = Array.from({ length: resultLength }, (_, index) =>
      atomicCharacterEncoding(target, index),
    );
    const byteValues = Array.from({ length: resultLength }, (_, index) =>
      atomicCharacterBytes(target, index),
    );
    for (let index = 0; index < selected.length; index += 1) {
      const destination = selected[index] ?? 0;
      const source = index % replacement.length;
      missing[destination] = isMissing(replacement, source) ? 1 : 0;
      values[destination] = atomicString(replacement, source);
      encodings[destination] = atomicCharacterEncoding(replacement, source);
      byteValues[destination] = atomicCharacterBytes(replacement, source);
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

function replaceFactor(
  target: RIntegerVector,
  selected: readonly number[],
  replacement: AtomicVector,
  resultLength: number,
  names: readonly string[] | undefined,
  context: OperatorContext,
): RIntegerVector {
  const levels = factorLevels(target);
  const values = Int32Array.from(
    { length: resultLength },
    (_, position) => target.values[position] ?? 0,
  );
  const missing = new Uint8Array(resultLength);
  for (let position = 0; position < target.length; position += 1) {
    if (isMissing(target, position)) missing[position] = 1;
  }
  if (resultLength > target.length) missing.fill(1, target.length);
  let invalidLevel = false;
  for (let offset = 0; offset < selected.length; offset += 1) {
    const destination = selected[offset] ?? 0;
    const source = offset % replacement.length;
    const label = isMissing(replacement, source)
      ? undefined
      : isFactor(replacement)
        ? factorLabelAt(replacement, source)
        : atomicString(replacement, source);
    const level = levels.indexOf(label);
    if (level < 0) {
      if (label !== undefined) invalidLevel = true;
      missing[destination] = 1;
      values[destination] = 0;
    } else {
      missing[destination] = 0;
      values[destination] = level + 1;
    }
    context.checkpoint();
  }
  if (invalidLevel) {
    context.warn({
      code: "NRW1009",
      message: "invalid factor level, NA generated",
    });
  }
  context.allocate(resultLength);
  const output = integerVector(values, compactMask(missing));
  const attributes = new Map(replacementAttributes(target, resultLength, names));
  const classes = attributes.get("class");
  if (classes !== undefined) {
    attributes.delete("class");
    attributes.set("class", classes);
  }
  const attributed = { ...output, attributes };
  return target.s4 === true ? { ...attributed, s4: true } : attributed;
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

function atomicString(value: AtomicVector, index: number): string {
  if (value.type === "character") return value.values[index] ?? "";
  if (value.type === "logical") return value.values[index] === 1 ? "TRUE" : "FALSE";
  if (value.type === "raw") return (value.values[index] ?? 0).toString(16).padStart(2, "0");
  if (value.type === "complex") {
    const real = value.real[index] ?? 0;
    const imaginary = value.imaginary[index] ?? 0;
    return `${String(real)}${imaginary < 0 ? "" : "+"}${String(imaginary)}i`;
  }
  return String(value.values[index] ?? 0);
}

function atomicCharacterEncoding(value: AtomicVector, index: number): RCharacterEncoding {
  return value.type === "character" ? characterEncodingAt(value, index) : "unknown";
}

function atomicCharacterBytes(value: AtomicVector, index: number): Uint8Array {
  return value.type === "character"
    ? characterBytesAt(value, index)
    : characterBytesFromValue(atomicString(value, index));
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

function valueReplacementLength(replacement: RValue): number {
  return isVector(replacement) || replacement.type === "pairlist" ? replacement.length : 1;
}

function restoreReplacementMissingNames(
  output: IndexableValue,
  selection: ReplacementSelection,
): IndexableValue {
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

function cloneList(
  target: RList,
  values: readonly RValue[],
  names: readonly string[] | undefined,
): RList {
  return cloneListLike(target, values, names);
}

function dataFrameReplacementResult(value: RList): RList {
  const classes = value.attributes.get("class");
  if (classes === undefined) return value;
  const attributes = new Map(value.attributes);
  attributes.delete("class");
  attributes.set("class", classes);
  return { ...value, attributes };
}

function cloneAsList(
  target: ListLike,
  values: readonly RValue[],
  names: readonly string[] | undefined,
  sourcePositions?: readonly number[],
): RList {
  const attributes = new Map(replacementAttributes(target, values.length, names, sourcePositions));
  return {
    type: "list",
    values: Object.freeze([...values]),
    length: values.length,
    attributes,
  };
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

function normalizeDataFrameColumn(
  target: Extract<RVector, { readonly type: "list" }>,
  replacement: RValue,
  context: OperatorContext,
): RValue {
  if (replacement.type === "expression") {
    const rows = dataFrameRowCount(target);
    if (replacement.values.length === rows) return replacement;
    if (replacement.values.length === 1 && rows > 1) {
      context.allocate(rows);
      return expressionValue(Array.from({ length: rows }, () => replacement.values[0]!));
    }
    throw new REvaluationError("NRE2116", "Data-frame columns have incompatible row counts.", {
      details: { rows, columns: target.length, replacementLength: replacement.values.length },
    });
  }
  if (!isVector(replacement) && replacement.type !== "pairlist") {
    throw new RTypeMismatchError(
      "NRT3131",
      "Data-frame replacement requires an atomic or list column.",
      { details: { type: replacement.type } },
    );
  }
  const rows = dataFrameRowCount(target);
  const dimensions = vectorDimensions(replacement);
  const replacementRows = dimensions?.[0] ?? replacement.length;
  if (replacementRows === rows) {
    return replacement.type === "pairlist"
      ? listValue(replacement.values, vectorNames(replacement))
      : replacement;
  }
  if (replacementRows === 1 && rows > 1) {
    const indices = integerVector(Array.from({ length: rows }, () => 1));
    return dimensions === undefined
      ? subsetVector(replacement, indices, context)
      : subsetDimensions(
          replacement,
          [indices, ...Array.from({ length: dimensions.length - 1 }, () => undefined)],
          false,
          context,
        );
  }
  throw new REvaluationError("NRE2116", "Data-frame columns have incompatible row counts.", {
    details: { rows, columns: target.length, replacementLength: replacementRows },
  });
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

function recyclingWarning(context: OperatorContext): void {
  context.warn({
    code: "NRW1001",
    message: "longer object length is not a multiple of shorter object length",
  });
}

function withExactNames<T extends AtomicVector>(value: T, names: readonly string[]): T {
  const attributes = new Map(value.attributes);
  attributes.set("names", characterVector(names));
  return { ...value, attributes };
}

function compactMask(mask: Uint8Array): Uint8Array | undefined {
  return mask.some((item) => item === 1) ? mask : undefined;
}

/** GNU R's error for subsetting a value that has no elements, named by its typeof(). */
export function notSubsettableMessage(value: RValue): string {
  return `object of type '${storageTypeName(value)}' is not subsettable`;
}

function storageTypeName(value: RValue): string {
  if (value.type === "builtin")
    return value.definition.formals !== undefined
      ? "closure"
      : value.definition.kind === "special"
        ? "special"
        : "builtin";
  if (value.type === "formula") return "language";
  return value.type === "null" ? "NULL" : value.type;
}
