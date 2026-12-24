import { REvaluationError, RTypeMismatchError, RUnsupportedFeatureError } from "./errors.js";
import {
  cloneList,
  compactMask,
  copyElementsBy,
  coordinateMatrixPositions,
  withClassAfterRowNames,
  extractVectorElement,
  integerPositions,
  replaceDimensions,
  replacementNumericPositions,
  replaceVectorElement,
  replaceVectorSubset,
  resolveDataFrameSubsetRows,
  resolveSubsetIndices,
  storageTypeName,
  subsetCoordinateMatrix,
  subsetDimensions,
  subsetExpressionRows,
  subsetVector,
} from "./subset.js";
import type { SelectedIndex } from "./subset.js";
import { languageEntries } from "./language.js";
import { makeUniqueNames } from "./unique-names.js";
import {
  characterVector,
  dataFrameRowCount,
  dataFrameRowNames,
  dataFrameValue,
  expressionValue,
  factorLabelAt,
  hasAutomaticRowSequence,
  integerVector,
  isAtomic,
  isDataFrame,
  isFactor,
  isMissing,
  isVector,
  listValue,
  logicalVector,
  optionalCharacterVector,
  R_NULL,
  vectorClasses,
  vectorDimensions,
  vectorNames,
  withAttribute,
  withClasses,
} from "./values.js";
import type {
  OperatorContext,
  RExpression,
  RIntegerVector,
  RList,
  RLogicalVector,
  RPairlist,
  RValue,
  RVector,
} from "./values.js";

/**
 * Work on one value that its class may define. Data-frame operations are written once as
 * generators that yield these requests. An asynchronous caller dispatches S3 methods for them and
 * a synchronous one applies the default behavior.
 */
export interface FrameOperation {
  readonly generic: "[" | "[[" | "[<-" | "[[<-" | "rep_len" | "as.matrix";
  readonly object: RValue;
  /** Subscripts, where undefined is an empty one. The length for `rep_len`. */
  readonly indices: readonly (RValue | undefined)[];
  readonly value?: RValue;
}
export type FrameProgram<T> = Generator<FrameOperation, T, RValue>;

type Frame = RList;
type ListValue = RList | RPairlist;

const MISSING_FRAME_SUBSCRIPT =
  "missing values are not allowed in subscripted assignments of data frames";
/** Classes whose own rep() and `[` methods keep the class. */
const REPEATABLE_CLASSES = new Set(["factor", "Date", "POSIXct", "difftime"]);
const NAME_ATTRIBUTES = new Set(["names", "dim", "dimnames"]);

/** Run a data-frame operation, offering each request to the caller before the default. */
export async function runFrameProgram<T>(
  program: FrameProgram<T>,
  context: OperatorContext,
  dispatch: (operation: FrameOperation) => Promise<RValue | undefined>,
): Promise<T> {
  let step = program.next();
  while (!step.done) {
    const operation = step.value;
    step = program.next((await dispatch(operation)) ?? classedColumnDefault(operation, context));
  }
  return step.value;
}

/** Run a data-frame operation without class methods for its columns. */
export function runFrameProgramNow<T>(program: FrameProgram<T>, context: OperatorContext): T {
  let step = program.next();
  while (!step.done) step = program.next(defaultFrameOperation(step.value, context));
  return step.value;
}

/** The default for a column with a class. The caller has counted the rows read or one stored cell. */
function classedColumnDefault(operation: FrameOperation, context: OperatorContext): RValue {
  const work = (): RValue => defaultFrameOperation(operation, context);
  const { generic, value } = operation;
  return generic === "[" || (value !== undefined && isVector(value) && value.length === 1)
    ? context.withoutSteps(work)
    : work();
}

/** What a request does when no class method takes it. */
export function defaultFrameOperation(operation: FrameOperation, context: OperatorContext): RValue {
  const { generic, object, indices, value = R_NULL } = operation;
  if (object.type === "expression" && generic === "[")
    return subsetExpressionRows(
      object,
      resolveSubsetIndices(integerVector(new Int32Array(object.length)), indices[0]),
      context,
    );
  if (!isVector(object) && object.type !== "pairlist") throw malformedColumn();
  const index = indices[0];
  switch (generic) {
    case "[": {
      if (vectorDimensions(object) === undefined)
        return keepClassAttribute(object, subsetVector(object, index, context));
      const output = subsetDimensions(object, indices, false, context);
      return vectorClasses(object)?.includes("AsIs") ? withClasses(output, ["AsIs"]) : output;
    }
    case "[[":
      return extractVectorElement(object, index ?? R_NULL, context);
    case "[<-":
      return (vectorDimensions(object)?.length ?? 1) > 1
        ? replaceDimensions(object, indices, value, context)
        : replaceVectorSubset(object, index, value, context);
    case "[[<-":
      return replaceVectorElement(object, index ?? R_NULL, value, context);
    case "rep_len":
      return repeatRows(object, index?.type === "integer" ? (index.values[0] ?? 0) : 0, context);
    case "as.matrix":
      throw new RUnsupportedFeatureError(
        "NRU6188",
        "Matrix subscripts on a data frame need the as.matrix() method.",
      );
  }
}

/** The attribute that belongs to a class of numbers and that its `[` method keeps. */
function keepClassAttribute(source: RVector | RPairlist, output: RVector): RVector {
  const classes = isVector(source) ? vectorClasses(source) : undefined;
  const name = classes?.includes("POSIXct")
    ? "tzone"
    : classes?.includes("difftime")
      ? "units"
      : undefined;
  const value = name === undefined ? undefined : source.attributes.get(name);
  return name === undefined || value === undefined ? output : withAttribute(output, name, value);
}

/** Leave a request to the caller only when the object's class could define a method. */
function* columnOperation(
  operation: FrameOperation,
  context: OperatorContext,
): FrameProgram<RValue> {
  const { generic, object, indices, value = R_NULL } = operation;
  if (object.type === "list" && isDataFrame(object)) {
    if (generic === "[") return yield* subsetFrame(object, indices, false, false, context);
    if (generic === "[<-") return yield* replaceFrame(object, indices, value, false, context);
  } else if (isVector(object) && object.attributes.has("class")) return yield operation;
  // The columns of a frame are copied in one operation, which the caller counts.
  return context.withoutSteps(() => defaultFrameOperation(operation, context));
}

function malformedColumn(): RTypeMismatchError {
  return new RTypeMismatchError("NRT3313", "The data-frame column is malformed.");
}

/** A column's rank decides how many empty subscripts follow the row subscript. */
function rowSubscripts(column: RValue, rows: RValue): readonly (RValue | undefined)[] {
  const rank =
    column.type === "list" && isDataFrame(column)
      ? 2
      : isVector(column)
        ? (vectorDimensions(column)?.length ?? 1)
        : 1;
  return [rows, ...Array.from({ length: rank - 1 }, () => undefined)];
}

/** Number of rows a value supplies as a column. */
function valueRowCount(value: RValue, context: OperatorContext): number {
  if (value.type === "null") return 0;
  if (value.type === "language") return languageEntries(value).length;
  if (!isVector(value) && value.type !== "pairlist" && value.type !== "expression") return 1;
  if (value.type === "list") {
    // The annotation keeps the checks below from being narrowed away.
    const frame: boolean = isDataFrame(value);
    if (frame) return dataFrameRowCount(value);
    if (isPosixLt(value))
      return value.values.reduce<number>((rows, component) => {
        context.checkpoint();
        return Math.max(rows, isVector(component) ? component.length : 0);
      }, 0);
  }
  if (value.type === "expression") return value.values.length;
  return vectorDimensions(value)?.[0] ?? value.length;
}

function isPosixLt(value: RVector | RPairlist): boolean {
  return value.type === "list" && vectorClasses(value)?.includes("POSIXlt") === true;
}

function isRectangular(value: RValue): boolean {
  return (
    isVector(value) &&
    ((vectorDimensions(value)?.length ?? 1) > 1 || (value.type === "list" && isDataFrame(value)))
  );
}

function counted(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

function rowCountError(supplied: number, needed: number): REvaluationError {
  return new REvaluationError(
    "NRE2116",
    `replacement has ${counted(supplied, "row")}, data has ${needed}`,
    { details: { rows: needed, replacementLength: supplied } },
  );
}

function zeroLengthError(): REvaluationError {
  return new REvaluationError("NRE2213", "replacement has length zero");
}

/** Take rows of a value by position. A missing position supplies NA, or NULL in a list. */
function takeRows(
  value: RVector | RPairlist,
  positions: readonly SelectedIndex[],
  context: OperatorContext,
): RVector {
  const rows = integerPositions(positions);
  if (value.type === "list" && isDataFrame(value))
    return runFrameProgramNow(
      subsetFrame(value, [rows, undefined], false, false, context),
      context,
    ) as RVector;
  const subscripts = rowSubscripts(value, rows);
  if (subscripts.length > 1) return subsetDimensions(value, subscripts, false, context);
  const source = withoutAttributes(value, (name) => !NAME_ATTRIBUTES.has(name) || name === "names");
  const output = context.withoutSteps(() => subsetVector(source, rows, context));
  if (!REPEATABLE_CLASSES.has(repeatableClass(value) ?? ""))
    return withoutAttributes(output, (name) => name === "names");
  const attributes = new Map(value.attributes);
  for (const name of NAME_ATTRIBUTES) attributes.delete(name);
  const names = output.attributes.get("names");
  if (names !== undefined) attributes.set("names", names);
  return { ...output, attributes };
}

function repeatableClass(value: RVector | RPairlist): string | undefined {
  return isVector(value)
    ? vectorClasses(value)?.find((name) => REPEATABLE_CLASSES.has(name))
    : undefined;
}

function repeatRows(value: RVector | RPairlist, length: number, context: OperatorContext): RVector {
  context.allocate(length);
  return takeRows(
    value,
    Array.from({ length }, (_, row) => row % value.length),
    context,
  );
}

function withoutAttributes<T extends RVector | RPairlist>(
  value: T,
  keep: (name: string) => boolean,
): T {
  return [...value.attributes.keys()].every(keep)
    ? value
    : { ...value, attributes: new Map([...value.attributes].filter(([name]) => keep(name))) };
}

/** Recycle a value that divides the row count, using rep() for its class. */
function* recycleRows(
  value: RValue,
  supplied: number,
  rows: number,
  context: OperatorContext,
): FrameProgram<RValue> {
  if (supplied === rows) return value;
  if (value.type === "expression") {
    context.allocate(rows);
    return expressionValue(Array.from({ length: rows }, (_, row) => value.values[row % supplied]!));
  }
  if (!isVector(value) && value.type !== "pairlist") throw replicateError(value);
  if (isVector(value) && value.attributes.has("class"))
    return yield { generic: "rep_len", object: value, indices: [integerVector([rows])] };
  return repeatRows(value, rows, context);
}

function replicateError(value: RValue): RTypeMismatchError {
  return new RTypeMismatchError(
    "NRT3131",
    `attempt to replicate an object of type '${storageTypeName(value)}'`,
  );
}

/** Columns keep neither the element names of an atomic value nor the names of a 1-d array. */
function storedColumn(value: RValue): RValue {
  if (!isVector(value)) return value;
  const rank = vectorDimensions(value)?.length;
  if (rank === 1) return withoutAttributes(value, (name) => name !== "dimnames");
  return isAtomic(value) && rank === undefined
    ? withoutAttributes(value, (name) => name !== "names")
    : value;
}

// Extraction -------------------------------------------------------------------------------------

/** `[` on a data frame with one or two subscripts. */
export function* subsetFrame(
  target: Frame,
  indices: readonly (RValue | undefined)[],
  drop: boolean,
  /** An explicit drop=TRUE also reduces a single row to a list. */
  dropSupplied: boolean,
  context: OperatorContext,
): FrameProgram<RValue> {
  const [first] = indices;
  if (indices.length === 1) {
    if (first === undefined || !isMatrixSubscript(first))
      return subsetFrameColumns(target, first, context);
    const matrix = yield { generic: "as.matrix", object: target, indices: [] };
    if (!isVector(matrix)) throw malformedColumn();
    return first.type !== "logical" && vectorDimensions(first)?.[1] === 2
      ? subsetCoordinateMatrix(matrix, first, context)
      : subsetVector(matrix, first, context);
  }
  if (indices.length !== 2)
    throw new RTypeMismatchError("NRT3310", "A data frame requires two subscripts.");
  const [rowIndex, columnIndex] = indices;
  const selectedColumns = resolveSubsetIndices(target, columnIndex);
  if (selectedColumns.some((position) => target.values[position ?? -1] === undefined)) {
    if (rowIndex !== undefined && drop && selectedColumns.length === 1) return R_NULL;
    throw undefinedColumns();
  }
  const sources = selectedColumns.map((position) => target.values[position as number]!);
  const classes = vectorClasses(target);
  const single = drop && sources.length === 1 && classes?.includes("tbl_df") !== true;
  if (rowIndex === undefined && single) return sources[0]!;
  const sourceNames = vectorNames(target);
  let columnNames = selectedColumns.map((position) => sourceNames?.[position as number] ?? "");
  if (columnIndex !== undefined) columnNames = uniqueNames(columnNames, context);
  if (rowIndex === undefined) {
    // Every row stays, so the result shares the columns and the row names of the frame.
    context.allocate(sources.length);
    context.checkpoint(sources.length);
    const output = dataFrameValue(sources as (RVector | RExpression)[], columnNames, target);
    return classes === undefined ? output : withClasses(output, classes);
  }

  const rowNames = dataFrameRowNames(target, context).values;
  const selectedRows = resolveDataFrameSubsetRows(rowNames.length, rowIndex, rowNames, context);
  const columns: (RVector | RExpression)[] = [];
  // Each column is one copy, and each selected row is looked up. Reading one cell is one step.
  const oneCell = single && selectedRows.length === 1;
  context.checkpoint(sources.length + (oneCell ? 0 : selectedRows.length));
  if (
    selectedRows.includes(undefined) &&
    (rowIndex.type === "integer" || rowIndex.type === "double") &&
    sources.some((column) => isVector(column) && vectorDimensions(column) !== undefined) &&
    Array.prototype.some.call(rowIndex.values, (row: number) => row >= rowNames.length + 1)
  )
    throw outOfBounds();
  const rows = integerPositions(selectedRows);
  for (const object of sources) {
    const column = yield* columnOperation(
      { generic: "[", object, indices: rowSubscripts(object, rows) },
      context,
    );
    if (!isVector(column) && column.type !== "expression") throw malformedColumn();
    columns.push(column);
  }
  if (single) return columns[0]!;
  if (drop && dropSupplied && selectedRows.length === 1 && columns.length > 0)
    return listValue(columns, columnNames);

  const outputRowNames = selectedRows.map((position) =>
    position === undefined ? "NA" : (rowNames[position] ?? String(position + 1)),
  );
  const repair =
    selectedRows.includes(undefined) || new Set(outputRowNames).size < outputRowNames.length;
  const integerLabels =
    !repair &&
    (target.attributes.get("row.names")?.type === "integer" ||
      hasAutomaticRowSequence(target, context));
  let output = dataFrameValue(
    columns,
    columnNames,
    repair ? uniqueNames(outputRowNames, context) : outputRowNames,
  );
  if (integerLabels)
    output = withAttribute(output, "row.names", integerVector(outputRowNames.map(Number)));
  if (classes !== undefined) output = withClasses(output, classes);
  if (columnIndex !== undefined || target.attributes.size === 3)
    return withClassAfterRowNames(output);
  // Selecting rows alone keeps other attributes of the frame, between names and row names.
  const attributes = new Map([["names", output.attributes.get("names") ?? R_NULL]]);
  for (const [name, value] of target.attributes)
    if (!output.attributes.has(name)) attributes.set(name, value);
  for (const [name, value] of output.attributes) attributes.set(name, value);
  return withClassAfterRowNames({ ...output, attributes });
}

/** Columns selected by one subscript, leaving the rows alone. */
export function subsetFrameColumns(
  target: Frame,
  index: RValue | undefined,
  context: OperatorContext,
): RList {
  if (index === undefined) return target;
  const selected = resolveSubsetIndices(target, index);
  if (selected.some((position) => position === undefined || position >= target.length))
    throw undefinedColumns();
  context.allocate(selected.length);
  const names = vectorNames(target);
  const output = listValue(
    selected.map((position) => {
      context.checkpoint();
      return target.values[position as number]!;
    }),
    names === undefined
      ? undefined
      : uniqueNames(
          selected.map((position) => names[position as number] ?? ""),
          context,
        ),
  );
  const attributes = new Map(output.attributes);
  for (const name of ["row.names", "class"]) {
    const value = target.attributes.get(name);
    if (value !== undefined) attributes.set(name, value);
  }
  return { ...output, attributes, automaticRowNames: target.automaticRowNames ?? false };
}

/** `[[` with a row and a column subscript. */
export function* extractFrameElement(
  target: Frame,
  indices: readonly (RValue | undefined)[],
  context: OperatorContext,
): FrameProgram<RValue> {
  const [rowIndex, columnIndex] = indices;
  if (indices.length !== 2 || rowIndex === undefined || columnIndex === undefined)
    throw new REvaluationError("NRE2204", "incorrect number of subscripts");
  const object = extractVectorElement(target, columnIndex, context);
  if (object.type === "null") return R_NULL;
  let index = rowIndex;
  if (rowIndex.type === "character") {
    const names = dataFrameRowNames(target, context).values;
    index = integerPositions(
      rowIndex.values.map((name, offset) => {
        const row = isMissing(rowIndex, offset) ? -1 : names.indexOf(name);
        return row < 0 ? undefined : row;
      }),
    );
  }
  const missing = "length" in index && index.length === 1 && isMissing(index, 0);
  if (missing) throw outOfBounds();
  context.checkpoint();
  return yield* columnOperation({ generic: "[[", object, indices: [index] }, context);
}

function outOfBounds(): REvaluationError {
  return new REvaluationError("NRE2202", "subscript out of bounds");
}

function undefinedColumns(): REvaluationError {
  return new REvaluationError("NRE2202", "undefined columns selected");
}

function uniqueNames(names: readonly string[], context: OperatorContext): string[] {
  return new Set(names).size === names.length
    ? [...names]
    : [...makeUniqueNames(characterVector(names), ".", context).values];
}

function isMatrixSubscript(index: RValue): index is RVector {
  return isVector(index) && vectorDimensions(index)?.length === 2;
}

// Replacement ------------------------------------------------------------------------------------

/** `[<-` and `[[<-` on a data frame with one or two subscripts. */
export function* replaceFrame(
  target: Frame,
  indices: readonly (RValue | undefined)[],
  value: RValue,
  element: boolean,
  context: OperatorContext,
): FrameProgram<RVector> {
  const [first, second] = indices;
  if (indices.length === 1) {
    if (element) return yield* replaceFrameColumn(target, first ?? R_NULL, value, context);
    if (first !== undefined) {
      if (isMatrixSubscript(first)) return yield* replaceFrameMask(target, first, value, context);
      rejectRectangularSubscript(first, context);
    }
    return yield* replaceFrameCells(target, undefined, first, value, context);
  }
  if (indices.length !== 2)
    throw new RTypeMismatchError("NRT3311", "A data frame requires two replacement subscripts.");
  return element
    ? yield* replaceFrameElement(target, first, second, value, context)
    : yield* replaceFrameCells(target, first, second, value, context);
}

/** `$<-` on a data frame, after dispatch. */
export function* replaceFrameMember(
  target: Frame,
  name: string,
  value: RValue,
  context: OperatorContext,
): FrameProgram<RList> {
  const position = vectorNames(target)?.indexOf(name) ?? -1;
  return yield* storeFrameColumn(
    target,
    position < 0 ? target.length : position,
    name,
    value,
    context,
  );
}

/** Check a value against the rows of the frame and recycle it to a whole column. */
function* wholeColumn(
  target: Frame,
  value: RValue,
  context: OperatorContext,
): FrameProgram<RValue> {
  const rows = dataFrameRowCount(target);
  const supplied = valueRowCount(value, context);
  if (
    supplied !== rows &&
    (supplied === 0 || supplied > rows || rows % supplied !== 0 || isRectangular(value))
  )
    throw rowCountError(supplied, rows);
  if (!isVector(value) && value.type !== "pairlist" && value.type !== "expression")
    throw replicateError(value);
  return yield* recycleRows(value, supplied, rows, context);
}

/** Replace, append or delete one whole column. */
function* storeFrameColumn(
  target: Frame,
  position: number,
  name: string,
  value: RValue,
  context: OperatorContext,
): FrameProgram<RList> {
  const names = vectorNames(target);
  if (value.type === "null")
    return position < target.length ? deleteColumns(target, new Set([position]), context) : target;
  const column = yield* wholeColumn(target, value, context);
  const values = [...target.values];
  // `[[<-` past the end supplies the columns between as unnamed NULL ones.
  while (values.length < position) values.push(R_NULL);
  values[position] = storedColumn(column);
  context.allocate(values.length);
  let outputNames = names;
  if (position >= target.length)
    outputNames = appendNames(
      names ?? target.values.map(() => ""),
      [...Array.from({ length: position - target.length }, () => ""), name],
      context,
    );
  return withClassAfterRowNames(cloneList(target, values, outputNames));
}

/** Add names for new columns, which are made unique without renaming existing ones. */
function appendNames(
  existing: readonly string[],
  added: readonly string[],
  context: OperatorContext,
): string[] {
  const used = new Set(existing);
  if (added.every((name) => used.size < used.add(name).size)) return [...existing, ...added];
  return [
    ...existing,
    ...makeUniqueNames(characterVector([...existing, ...added]), ".", context).values.slice(
      existing.length,
    ),
  ];
}

function deleteColumns(
  target: Frame,
  removed: ReadonlySet<number>,
  context: OperatorContext,
): RList {
  const kept = target.values.flatMap((_, position) => (removed.has(position) ? [] : [position]));
  context.allocate(kept.length);
  return withClassAfterRowNames(
    cloneList(
      target,
      kept.map((position) => target.values[position]!),
      vectorNames(target)?.filter((_, position) => !removed.has(position)),
      kept,
    ),
  );
}

function* replaceFrameColumn(
  target: Frame,
  index: RValue,
  value: RValue,
  context: OperatorContext,
): FrameProgram<RVector> {
  const length = isVector(index) ? index.length : index.type === "null" ? 0 : 1;
  if (length > 1) return yield* replaceNestedElement(target, index, value, context);
  if (length === 0) throw noElement("OneIndex");
  if (index.type === "character") {
    const name = index.values[0] ?? "";
    if (isMissing(index, 0))
      throw new REvaluationError("NRE2212", "missing value where TRUE/FALSE needed");
    return yield* replaceFrameMember(target, name, value, context);
  }
  const position = columnPosition(target, index);
  return yield* storeFrameColumn(target, position, `V${position + 1}`, value, context);
}

/**
 * `[[<-` with several subscripts, which select an element inside a column. The value has to fit the
 * rows of the frame first, as a whole column does.
 */
function* replaceNestedElement(
  target: Frame,
  index: RValue,
  value: RValue,
  context: OperatorContext,
): FrameProgram<RVector> {
  const supplied = value.type === "null" ? value : yield* wholeColumn(target, value, context);
  const columns = listValue(target.values, vectorNames(target));
  // Logical subscripts count as the numbers 1 and 0 on the way into the column.
  const path = index.type === "logical" ? integerVector(index.values, index.missing) : index;
  const output = replaceVectorElement(columns, path, supplied, context);
  if (output.type !== "list") throw malformedColumn();
  return { ...target, values: output.values };
}

function noElement(place: string): REvaluationError {
  return new REvaluationError("NRE2204", `attempt to select less than one element in ${place}`);
}

function manyElements(): REvaluationError {
  return new REvaluationError(
    "NRE2204",
    "attempt to select more than one element in integerOneIndex",
  );
}

function columnPosition(target: Frame, index: RValue): number {
  if (index.type !== "integer" && index.type !== "double" && index.type !== "logical")
    throw invalidSubscript(index);
  if (isMissing(index, 0) || Number.isNaN(index.values[0])) throw manyElements();
  const position = Math.trunc(index.values[0] ?? 0);
  if (position > 0) return position - 1;
  if (position === 0) throw zeroSubscript(index, "OneIndex <real>");
  const others = target.values.flatMap((_, column) => (column === -position - 1 ? [] : [column]));
  if (others.length !== 1)
    throw new REvaluationError("NRE2205", "invalid negative subscript in get1index <real>");
  return others[0]!;
}

function zeroSubscript(index: RValue, real: string): REvaluationError {
  return noElement(index.type === "double" ? real : "integerOneIndex");
}

function invalidSubscript(index: RValue): RTypeMismatchError {
  return new RTypeMismatchError(
    "NRT3301",
    `invalid 'type' (${storageTypeName(index)}) of argument`,
  );
}

/** `[[<-` with a row and a column subscript. */
function* replaceFrameElement(
  target: Frame,
  rowIndex: RValue | undefined,
  columnIndex: RValue | undefined,
  value: RValue,
  context: OperatorContext,
): FrameProgram<RVector> {
  for (const index of [rowIndex, columnIndex])
    if (index !== undefined && isVector(index) && index.length === 1 && isMissing(index, 0))
      throw new REvaluationError("NRE2212", "missing value where TRUE/FALSE needed");
  const rows = resolveFrameRows(target, rowIndex, context);
  const columns = selectFrameColumns(target, columnIndex, true);
  if (rows.selected === 0 || columns.positions.length === 0) throw noElement("OneIndex");
  if (rows.selected > 1 || columns.positions.length > 1)
    throw new REvaluationError("NRE2204", "only a single element should be replaced");
  const position = columns.positions[0]!;
  if (position >= target.length)
    throw new REvaluationError(
      "NRE2202",
      `replacing element in non-existent column: ${columnIndex?.type === "character" ? columns.added[0]! : position + 1}`,
    );
  context.checkpoint();
  const values = extendColumns(target, rows, context);
  values[position] = yield* columnOperation(
    {
      generic: "[[<-",
      object: values[position]!,
      indices: [integerVector([(rows.positions[0] ?? 0) + 1])],
      value,
    },
    context,
  );
  return frameWithRows(target, values, vectorNames(target), rows, context);
}

interface FrameRows {
  /** The selected rows, which are not listed when an empty subscript selects all of them. */
  readonly positions: readonly number[];
  readonly selected: number;
  readonly length: number;
  /** Labels of the rows after the existing ones. */
  readonly added: readonly string[];
  /** Whether numeric subscripts added the rows, which keeps integer row names. */
  readonly numbered: boolean;
}

function resolveFrameRows(
  target: Frame,
  index: RValue | undefined,
  context: OperatorContext,
): FrameRows {
  const count = dataFrameRowCount(target);
  const existing = { length: count, added: [], numbered: false };
  if (index === undefined) return { ...existing, positions: [], selected: count };
  if (index.type === "null") return { ...existing, positions: [], selected: 0 };
  if (!isAtomic(index) || index.type === "complex" || index.type === "raw")
    throw invalidSubscript(index);
  if (isFactor(index)) throw new REvaluationError("NRE2213", "'max' not meaningful for factors");
  if (hasMissingSubscript(index)) throw missingFrameSubscript();
  if (index.type === "logical") {
    if (index.length > count)
      throw new REvaluationError("NRE2222", "non-existent rows not allowed");
    const positions: number[] = [];
    if (index.length > 0)
      for (let row = 0; row < count; row += 1)
        if (index.values[row % index.length] === 1) positions.push(row);
    return { ...existing, positions, selected: positions.length };
  }
  if (index.type === "character") {
    const rows = new Map<string, number>();
    for (const [row, name] of dataFrameRowNames(target, context).values.entries())
      if (name !== "" && !rows.has(name)) rows.set(name, row);
    const added: string[] = [];
    const positions = index.values.map((name) => {
      context.checkpoint();
      return rows.get(name) ?? count + added.push(name) - 1;
    });
    return {
      positions,
      selected: positions.length,
      length: count + added.length,
      added,
      numbered: false,
    };
  }
  const positions = replacementNumericPositions(index, count) as readonly number[];
  let length = count;
  for (const row of positions) length = Math.max(length, row + 1);
  context.allocate(length - count);
  const added = Array.from({ length: length - count }, (_, row) => String(count + row + 1));
  return { positions, selected: positions.length, length, added, numbered: true };
}

function hasMissingSubscript(index: RVector): boolean {
  return (
    index.missing?.some((missing) => missing === 1) === true ||
    (index.type === "double" && index.values.some((value) => Number.isNaN(value)))
  );
}

function missingFrameSubscript(): REvaluationError {
  return new REvaluationError("NRE2212", MISSING_FRAME_SUBSCRIPT);
}

interface FrameColumns {
  readonly positions: readonly number[];
  readonly length: number;
  /** Requested names of the columns after the existing ones. */
  readonly added: readonly string[];
}

function selectFrameColumns(
  target: Frame,
  index: RValue | undefined,
  rowsSupplied: boolean,
): FrameColumns {
  const count = target.length;
  const existing = { length: count, added: [] };
  if (index === undefined)
    return { ...existing, positions: target.values.map((_, position) => position) };
  if (index.type === "null") return { ...existing, positions: [] };
  if (!isAtomic(index) || index.type === "complex" || index.type === "raw")
    throw invalidSubscript(index);
  if (isFactor(index)) throw new REvaluationError("NRE2213", "'min' not meaningful for factors");
  if (hasMissingSubscript(index)) throw missingFrameSubscript();
  if (index.type === "character") {
    const names = vectorNames(target) ?? [];
    const added: string[] = [];
    const positions = index.values.map((name) => {
      const position = name === "" ? -1 : names.indexOf(name);
      return position < 0 ? count + added.push(name) - 1 : position;
    });
    return { positions, length: count + added.length, added };
  }
  const positions: number[] = [];
  if (index.type === "logical") {
    const length = index.length === 0 ? 0 : Math.max(count, index.length);
    for (let position = 0; position < length; position += 1)
      if (index.values[position % index.length] === 1) positions.push(position);
    if (positions.some((position) => position >= count))
      throw rowsSupplied
        ? new REvaluationError("NRE2212", "missing value where TRUE/FALSE needed")
        : manyElements();
  } else positions.push(...(replacementNumericPositions(index, count) as readonly number[]));
  const length = positions.reduce((most, position) => Math.max(most, position + 1), count);
  return {
    positions,
    length,
    added: Array.from({ length: length - count }, (_, offset) => `V${count + offset + 1}`),
  };
}

function resolveFrameColumns(
  target: Frame,
  index: RValue | undefined,
  value: RValue,
  rowsSupplied: boolean,
): FrameColumns {
  const columns = selectFrameColumns(target, index, rowsSupplied);
  if (
    value.type !== "null" &&
    (index?.type === "integer" || index?.type === "double") &&
    index.values.some((position) => Math.trunc(position) === 0) &&
    !index.values.some((position) => position <= -1)
  )
    throw zeroSubscript(index, rowsSupplied ? "get1index <real>" : "OneIndex <real>");
  if (new Set(columns.positions).size < columns.positions.length) throw duplicateColumns();
  const present = new Set(columns.positions);
  for (let position = target.length; position < columns.length; position += 1)
    if (!present.has(position))
      throw new REvaluationError("NRE2221", "new columns would leave holes after existing columns");
  // Columns added by number take the names of a list, in the order of the subscripts.
  const classes = value.type === "list" ? value.attributes.get("class") : undefined;
  // The storage names of a POSIXlt value are those of its components.
  const components = classes?.type === "character" && classes.values.includes("POSIXlt");
  const names =
    (value.type === "list" || value.type === "pairlist") && !components
      ? vectorNames(value)
      : undefined;
  if (columns.added.length === 0 || index?.type === "character" || !names?.length) return columns;
  const added = columns.positions.flatMap((position, offset) =>
    position < target.length ? [] : [names[offset % names.length] ?? ""],
  );
  return { ...columns, added };
}

function duplicateColumns(): REvaluationError {
  return new REvaluationError("NRE2212", "duplicate subscripts for columns");
}

/** A data frame or higher array is not a set of columns; GNU R compares its rows first. */
function rejectRectangularSubscript(index: RValue, context: OperatorContext): void {
  if (!isVector(index)) return;
  const frame = index.type === "list" && isDataFrame(index);
  const dimensions = vectorDimensions(index);
  if (!frame && (dimensions?.length ?? 1) < 3) return;
  const columns = frame ? index.values : [index];
  if (columns.some((column) => isVector(column) && hasMissingSubscript(column)))
    throw missingFrameSubscript();
  const rows = frame ? dataFrameRowCount(index) : (dimensions?.[0] ?? 0);
  const seen = new Set<string>();
  for (let row = 0; row < rows; row += 1) {
    const key: string[] = [];
    for (const column of columns) {
      if (!isAtomic(column) || column.type === "complex") continue;
      for (let cell = row; cell < column.length; cell += rows) {
        context.checkpoint();
        key.push(String(column.values[cell]));
      }
    }
    seen.add(JSON.stringify(key));
  }
  if (seen.size < rows) throw duplicateColumns();
  if (frame) throw new REvaluationError("NRE2212", "cannot xtfrm data frames");
}

/** Assign whole columns, or the selected rows of columns. */
function* replaceFrameCells(
  target: Frame,
  rowIndex: RValue | undefined,
  columnIndex: RValue | undefined,
  value: RValue,
  context: OperatorContext,
): FrameProgram<RVector> {
  const rowsSupplied = rowIndex !== undefined;
  const rows = resolveFrameRows(target, rowIndex, context);
  const columns = resolveFrameColumns(target, columnIndex, value, rowsSupplied);
  const { positions } = columns;
  // An empty column subscript adds no rows. Any other subscript that selects no columns does.
  const emptySubscript =
    columnIndex?.type === "null" ||
    (columnIndex !== undefined && isVector(columnIndex) && columnIndex.length === 0);
  if (
    positions.length === 0 &&
    (rows.length === dataFrameRowCount(target) || emptySubscript || !rowsSupplied)
  )
    return target;
  if (value.type === "null") {
    if (!rowsSupplied) return deleteColumns(target, new Set(positions), context);
    if (columns.length > target.length) throw outOfBounds();
    if (rows.selected > 0) throw zeroLengthError();
    return withClassAfterRowNames(target);
  }
  if (rowsSupplied && rows.selected === 0 && columns.length === target.length)
    return withClassAfterRowNames(target);
  const cells = yield* columnValues(target, value, positions, rows, rowsSupplied, context);
  const values = rowsSupplied ? extendColumns(target, rows, context) : [...target.values];
  const removed = new Set<number>();
  const subscript = rowsSupplied ? integerPositions(rows.positions) : undefined;
  // Setting some cells of a column is less work than storing a whole one.
  context.checkpoint(rowsSupplied ? Math.ceil(positions.length / 4) : positions.length);
  for (const [offset, position] of positions.entries()) {
    const cell = cells[offset];
    if (cell === undefined) {
      // A new column is deleted only after its place is made.
      values[position] ??= R_NULL;
      removed.add(position);
    } else if (subscript === undefined) values[position] = storedColumn(cell);
    else if (position >= target.length) {
      if (!isVector(cell) && cell.type !== "pairlist") throw malformedColumn();
      const sources = new Array<SelectedIndex>(rows.length).fill(undefined);
      for (const [source, row] of rows.positions.entries()) sources[row] = source;
      context.allocate(rows.length);
      const added = takeRows(cell, sources, context);
      values[position] = storedColumn(
        added.type === "list" || vectorDimensions(added) !== undefined
          ? added
          : withoutAttributes(added, (name) => name !== "names"),
      );
    } else if (rows.selected > 0) {
      const object = values[position]!;
      values[position] = yield* columnOperation(
        { generic: "[<-", object, indices: rowSubscripts(object, subscript), value: cell },
        context,
      );
    }
  }
  // Columns that do not change are shared, so cells and rows need storage for new columns alone.
  context.allocate(rowsSupplied ? values.length - target.length : values.length);
  let names = vectorNames(target);
  if (columns.length > target.length)
    names = appendNames(names ?? target.values.map(() => ""), columns.added, context);
  let output = frameWithRows(target, values, names, rows, context);
  if (columns.length > target.length) {
    // Appended names are set after the row names.
    const attributes = new Map(output.attributes);
    attributes.delete("names");
    attributes.set("names", output.attributes.get("names") ?? R_NULL);
    output = withClassAfterRowNames({ ...output, attributes });
  }
  return removed.size === 0 ? output : deleteColumns(output, removed, context);
}

/**
 * Split a value into one part per selected column, checked and recycled to the selected rows.
 * An undefined part deletes its column.
 */
function* columnValues(
  target: Frame,
  value: RValue,
  positions: readonly number[],
  rows: FrameRows,
  rowsSupplied: boolean,
  context: OperatorContext,
): FrameProgram<readonly (RValue | undefined)[]> {
  const count = positions.length;
  const needed = rows.selected;
  if (value.type === "list" || value.type === "pairlist")
    return yield* listColumnValues(value, count, needed, rowsSupplied, context);
  if (!isAtomic(value) && value.type !== "expression")
    throw rowsSupplied && value.type !== "language" && value.type !== "symbol"
      ? new RTypeMismatchError(
          "NRT3306",
          `object of type '${storageTypeName(value)}' is not subsettable`,
        )
      : replicateError(value);
  if (count === 1) {
    const supplied = valueRowCount(value, context);
    const existingRows = dataFrameRowCount(target);
    if (supplied === needed) return [value];
    if (supplied === 0) {
      if (needed === 0) return [value];
      if (rowsSupplied) throw zeroLengthError();
      return [missingRows(value as RVector, needed, context)];
    }
    if (needed === 0 && rowsSupplied) {
      if (supplied > existingRows || existingRows % supplied !== 0)
        throw rowCountError(supplied, existingRows);
      return [value];
    }
    if (supplied > needed || needed % supplied !== 0) throw rowCountError(supplied, needed);
    if (isRectangular(value)) throw rowCountError(supplied, existingRows);
    return [yield* recycleRows(value, supplied, needed, context)];
  }
  if (value.type === "expression") throw replicateError(value);
  const plain = plainCells(value, context);
  const supplied = plain.length;
  const cells = needed * count;
  if (supplied < cells && (supplied === 0 || cells % supplied !== 0))
    throw new REvaluationError(
      "NRE2213",
      `replacement has ${counted(supplied, "item")}, need ${cells}`,
    );
  if (cells === 0) {
    if (!rowsSupplied) throw outOfBounds();
    return positions.map(() => plain);
  }
  if (supplied > cells)
    context.warn({ code: "NRW1001", message: matrixSizeMessage(supplied, needed, count) });
  context.allocate(cells);
  return positions.map((_, column) =>
    takeRows(
      plain,
      Array.from({ length: needed }, (_, row) => (column * needed + row) % supplied),
      context,
    ),
  );
}

function missingRows(value: RVector, rows: number, context: OperatorContext): RVector {
  context.allocate(rows);
  return takeRows(value, new Array<SelectedIndex>(rows).fill(undefined), context);
}

/** The cells of a value spread over several columns, which lose its class. */
function plainCells(value: RVector, context: OperatorContext): RVector {
  if (value.type === "integer" && isFactor(value)) {
    context.allocate(value.length);
    return optionalCharacterVector(
      Array.from({ length: value.length }, (_, index) => factorLabelAt(value, index)),
    );
  }
  return withoutAttributes(value, () => false);
}

function matrixSizeMessage(supplied: number, rows: number, columns: number): string {
  const partial = (extent: number) => Math.max(supplied, extent) % Math.min(supplied, extent) !== 0;
  for (const [extent, axis] of [
    [rows, "rows"],
    [columns, "columns"],
  ] as const)
    if (partial(extent))
      return `data length [${supplied}] is not a sub-multiple or multiple of the number of ${axis} [${extent}]`;
  return `data length differs from size of matrix: [${supplied} != ${rows} x ${columns}]`;
}

function* listColumnValues(
  value: ListValue,
  count: number,
  needed: number,
  rowsSupplied: boolean,
  context: OperatorContext,
): FrameProgram<readonly (RValue | undefined)[]> {
  if (value.length === 0) {
    if (rowsSupplied && needed > 0) throw zeroLengthError();
    return Array.from({ length: count }, () => (rowsSupplied ? listValue([]) : undefined));
  }
  if (value.length > count)
    context.warn({
      code: "NRW1001",
      message: `provided ${counted(value.length, "variable")} to replace ${count} variables`,
    });
  const output: (RValue | undefined)[] = [];
  for (let offset = 0; offset < count; offset += 1) {
    const element = value.values[offset % value.length] ?? R_NULL;
    if (element.type === "null") {
      if (rowsSupplied) throw zeroLengthError();
      output.push(undefined);
      continue;
    }
    if (offset >= value.length) {
      output.push(output[offset % value.length]);
      continue;
    }
    if (!isVector(element) && element.type !== "pairlist" && element.type !== "expression")
      throw replicateError(element);
    const supplied = valueRowCount(element, context);
    if (supplied === needed || (needed === 0 && rowsSupplied)) output.push(element);
    else if (supplied === 0) {
      if (rowsSupplied || element.type === "expression") throw zeroLengthError();
      output.push(
        element.type === "pairlist" ? listValue([]) : missingRows(element, needed, context),
      );
    } else if (isRectangular(element) && supplied < needed)
      throw new REvaluationError(
        "NRE2116",
        `replacement element ${offset + 1} is a matrix/data frame of ${counted(supplied, "row")}, need ${needed}`,
      );
    else if (supplied < needed) {
      if (needed % supplied !== 0)
        throw new REvaluationError(
          "NRE2116",
          `replacement element ${offset + 1} has ${counted(supplied, "row")}, need ${needed}`,
        );
      output.push(yield* recycleRows(element, supplied, needed, context));
    } else {
      context.warn({
        code: "NRW1001",
        message: `replacement element ${offset + 1} has ${counted(supplied, "row")} to replace ${needed} rows`,
      });
      if (element.type === "expression") throw replicateError(element);
      output.push(
        takeRows(
          element,
          Array.from({ length: needed }, (_, row) => row),
          context,
        ),
      );
    }
  }
  return output;
}

/** Existing columns with rows added after the current ones. */
function extendColumns(target: Frame, rows: FrameRows, context: OperatorContext): RValue[] {
  const count = dataFrameRowCount(target);
  if (rows.length === count) return [...target.values];
  return target.values.map((column) => {
    if (!isVector(column) && column.type !== "pairlist") throw malformedColumn();
    if (column.type === "list" && isDataFrame(column))
      throw new REvaluationError(
        "NRE2213",
        "number of items to replace is not a multiple of replacement length",
      );
    const dimensions = vectorDimensions(column);
    if (dimensions !== undefined && dimensions.length > 1)
      return extendMatrixRows(column as RVector, dimensions, rows, context);
    const output = context.withoutSteps(() =>
      copyElementsBy(
        column,
        rows.length,
        (row) => (row < column.length ? row : undefined),
        context,
      ),
    );
    const attributes = new Map(column.attributes);
    for (const name of NAME_ATTRIBUTES) attributes.delete(name);
    return { ...output, attributes };
  });
}

/** New rows of a matrix column repeat its first cell, as observed in GNU R. */
function extendMatrixRows(
  column: RVector,
  dimensions: readonly number[],
  rows: FrameRows,
  context: OperatorContext,
): RVector {
  const count = dimensions[0] ?? 0;
  const slices = dimensions.slice(1).reduce((product, extent) => product * extent, 1);
  const output = copyElementsBy(
    column,
    rows.length * slices,
    (cell) => {
      const row = cell % rows.length;
      return row < count
        ? Math.floor(cell / rows.length) * count + row
        : count === 0
          ? undefined
          : 0;
    },
    context,
  );
  const attributes = new Map(column.attributes);
  attributes.set("dim", integerVector([rows.length, ...dimensions.slice(1)]));
  const dimNames = column.attributes.get("dimnames");
  const rowNames = dimNames?.type === "list" ? dimNames.values[0] : undefined;
  if (dimNames?.type === "list" && rowNames?.type === "character")
    attributes.set("dimnames", {
      ...dimNames,
      values: Object.freeze([
        characterVector([...rowNames.values, ...rows.added]),
        ...dimNames.values.slice(1),
      ]),
    });
  return { ...output, attributes };
}

function frameWithRows(
  target: Frame,
  values: readonly RValue[],
  names: readonly string[] | undefined,
  rows: FrameRows,
  context: OperatorContext,
): RList {
  const output = cloneList(target, values, names);
  if (rows.added.length === 0) return withClassAfterRowNames(output);
  const attributes = new Map(output.attributes);
  attributes.set(
    "row.names",
    numberedRowLabels(target, rows) ??
      characterVector(
        uniqueNames([...dataFrameRowNames(target, context).values, ...rows.added], context),
      ),
  );
  return withClassAfterRowNames({ ...output, attributes, automaticRowNames: false });
}

/** Integer row names with the numbers of the added rows, when all of them differ. */
function numberedRowLabels(target: Frame, rows: FrameRows): RIntegerVector | undefined {
  const stored = target.attributes.get("row.names");
  if (!rows.numbered || (stored?.type !== "integer" && target.automaticRowNames !== true))
    return undefined;
  const count = dataFrameRowCount(target);
  const labels = Int32Array.from({ length: rows.length }, (_, row) => row + 1);
  // The two-element form [NA, -n] stands for the numbers from 1.
  if (stored?.type === "integer" && !(stored.length === 2 && isMissing(stored, 0))) {
    if (stored.values.some((label) => label > count && label <= rows.length)) return undefined;
    labels.set(stored.values);
  }
  return integerVector(labels);
}

/** Cells selected by a logical matrix of the frame's shape, or by rows of two numbers. */
function* replaceFrameMask(
  target: Frame,
  index: RVector,
  value: RValue,
  context: OperatorContext,
): FrameProgram<RVector> {
  const rows = dataFrameRowCount(target);
  const dimensions = vectorDimensions(index);
  if (index.type === "logical") {
    if (dimensions?.[0] === rows && dimensions[1] === target.length)
      return yield* assignMaskedCells(target, index, value, undefined, context);
  } else if ((index.type === "integer" || index.type === "double") && dimensions?.[1] === 2) {
    const count = dimensions[0] ?? 0;
    const supplied = itemCount(value);
    if (supplied === 0)
      throw new REvaluationError("NRE2213", "missing value where TRUE/FALSE needed");
    if (count > 0 && (supplied > count || count % supplied !== 0))
      context.warn({
        code: "NRW1001",
        message: "number of items to replace is not a multiple of replacement length",
      });
    const positions = coordinateMatrixPositions(index, [rows, target.length], undefined, context);
    const cells = new Uint8Array(rows * target.length);
    context.allocate(cells.length);
    const order = positions.flatMap((position, row) => (position == null ? [] : [row]));
    for (const row of order) cells[positions[row]!] = 1;
    const selected = cells.reduce((total, cell) => total + cell, 0);
    if (selected === 0) return target;
    if (selected !== count) throw wrongValueLength();
    // Values pair with the subscript's rows, while cells are visited down each column.
    order.sort((left, right) => positions[left]! - positions[right]!);
    return yield* assignMaskedCells(
      target,
      logicalVector(cells),
      value,
      order.map((row) => row % supplied),
      context,
    );
  }
  throw new RTypeMismatchError("NRT3317", "unsupported matrix index in replacement");
}

function wrongValueLength(): REvaluationError {
  return new REvaluationError("NRE2220", "'value' is the wrong length");
}

function itemCount(value: RValue): number {
  if (value.type === "null") return 0;
  if (value.type === "language") return languageEntries(value).length;
  return isVector(value) || value.type === "pairlist" || value.type === "expression"
    ? value.length
    : 1;
}

/** Assign down each column in turn. `order` gives the value for each cell when it is not cyclic. */
function* assignMaskedCells(
  target: Frame,
  mask: RLogicalVector,
  value: RValue,
  order: readonly number[] | undefined,
  context: OperatorContext,
): FrameProgram<RVector> {
  const rows = dataFrameRowCount(target);
  const counts = target.values.map((_, column) => {
    let total = 0;
    for (let row = 0; row < rows; row += 1) {
      const cell = column * rows + row;
      if (!isMissing(mask, cell) && mask.values[cell] === 1) total += 1;
    }
    return total;
  });
  const selected = counts.reduce((total, count) => total + count, 0);
  if (selected === 0) return target;
  const supplied = itemCount(value);
  if (supplied === 0) throw zeroLengthError();
  if (order === undefined && (supplied > selected || selected % supplied !== 0))
    throw wrongValueLength();
  let items: RVector | undefined;
  if (supplied > 1) {
    if (!isVector(value) && value.type !== "pairlist") throw replicateError(value);
    // A frame, matrix or other list supplies its elements alone.
    items = repeatableClass(value)
      ? (value as RVector)
      : ({ ...withoutAttributes(value, () => false) } as RVector);
  }
  const single =
    value.type === "list" || value.type === "pairlist" ? listValue(value.values) : value;
  const values = [...target.values];
  let start = 0;
  for (const [column, count] of counts.entries()) {
    if (count === 0) continue;
    const from = start;
    start += count;
    const offset = column * rows;
    const rowMask = logicalVector(
      mask.values.slice(offset, offset + rows),
      mask.missing === undefined
        ? undefined
        : compactMask(Uint8Array.from(mask.missing.slice(offset, offset + rows))),
    );
    const object = values[column]!;
    values[column] = yield* columnOperation(
      {
        generic: "[<-",
        object,
        indices: rowSubscripts(object, rowMask),
        value:
          items === undefined
            ? single
            : takeRows(
                items,
                Array.from(
                  { length: count },
                  (_, cell) => order?.[from + cell] ?? (from + cell) % supplied,
                ),
                context,
              ),
      },
      context,
    );
  }
  context.allocate(values.length);
  return withClassAfterRowNames(cloneList(target, values, vectorNames(target)));
}
