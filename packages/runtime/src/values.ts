import type { FrameProgram } from "./data-frame-subset.js";
import type {
  AstNode,
  CallExpressionNode,
  FunctionParameter,
  ProgramNode,
  RetainedParseResult,
  StringLiteralNode,
} from "@nativr/ast";

import { RTypeMismatchError } from "./errors.js";
import type { CharacterFormat } from "./number-text.js";
import { languageSyntaxMetadata, withLanguageSyntaxMetadata } from "./language-metadata.js";

/** Browser-owned library containing source-only package bundles supplied by the host. */
export const NATIVR_PACKAGE_LIBRARY_PATH = "nativr://package";

/** Browser-owned library containing the runtime's registered base and recommended namespaces. */
export const NATIVR_SYSTEM_LIBRARY_PATH = "nativr://runtime/library";

/** Hidden package-resource root used while evaluating retained source-package programs. */
export const NATIVR_PACKAGE_SOURCE_RESOURCE_ROOT = ".nativr/source";

/** Evaluator-owned state selecting the current package's read-only source resource root. */
export const PACKAGE_SOURCE_EVALUATION_DIRECTORY_STATE_KEY =
  "runtime.packageSourceEvaluationDirectory";

/** Session option values shared with the base builtins and top-level script evaluator. */
export const BASE_OPTIONS_STATE_KEY = "base.options";

/** Evaluator-owned source file applied to closures created while source() keeps references. */
export const SOURCE_REFERENCE_CONTEXT_STATE_KEY = "runtime.sourceReferenceContext";

/** Session hook used by the runtime's @ replacement path without depending on methods/base. */
export const S4_SLOT_REPLACEMENT_VALIDATOR_STATE_KEY = "runtime.s4SlotReplacementValidator";

/** Package-layer validation for one formal S4 slot replacement. */
export type S4SlotReplacementValidator = (
  object: RValue,
  name: string,
  value: RValue,
  operator: "@" | "slot",
) => void;

/** Attribute storage prepared for names, dimensions, class, and later extensions. */
export type RAttributes = ReadonlyMap<string, RValue>;

/** Shared fields for immutable atomic vectors. */
export interface RVectorBase {
  readonly attributes: RAttributes;
  readonly length: number;
  readonly missing?: Uint8Array;
  /** Internal formal-object bit corresponding to GNU R's S4 object marker. */
  readonly s4?: boolean;
}

const vectorStorageCapacities = new WeakMap<RVectorBase, number>();

/** Record hidden backing capacity for an evaluator-owned copy-on-modify vector. */
export function registerVectorStorageCapacity<T extends RVectorBase>(
  value: T,
  capacity: number,
): T {
  vectorStorageCapacities.set(value, capacity);
  return value;
}

/** Read hidden backing capacity without exposing it through R values or wire serialization. */
export function vectorStorageCapacity(value: RVectorBase): number {
  return vectorStorageCapacities.get(value) ?? value.length;
}

/** A logical vector with 0/1 values and an independent missing mask. */
export interface RLogicalVector extends RVectorBase {
  readonly type: "logical";
  readonly values: Uint8Array;
  readonly missing?: Uint8Array;
}

/** A signed 32-bit integer vector. */
export interface RIntegerVector extends RVectorBase {
  readonly type: "integer";
  readonly values: Int32Array;
  readonly missing?: Uint8Array;
}

/** A double vector that keeps ordinary NaN distinct from R NA. */
export interface RDoubleVector extends RVectorBase {
  readonly type: "double";
  readonly values: Float64Array;
  readonly missing?: Uint8Array;
}

/** A complex vector stored as parallel real and imaginary double arrays. */
export interface RComplexVector extends RVectorBase {
  readonly type: "complex";
  readonly real: Float64Array;
  readonly imaginary: Float64Array;
  readonly missing?: Uint8Array;
}

/** A byte vector. Raw values never carry R missing values. */
export interface RRawVector extends RVectorBase {
  readonly type: "raw";
  readonly values: Uint8Array;
}

/** A character vector with an independent missing mask. */
export type RCharacterEncoding = "unknown" | "latin1" | "UTF-8" | "bytes";

export interface RCharacterVector extends RVectorBase {
  readonly type: "character";
  readonly values: readonly string[];
  readonly missing?: Uint8Array;
  /** Per-element declared encoding marks; ASCII and missing strings are always `unknown`. */
  readonly encodings: readonly RCharacterEncoding[];
  /** Exact encoded bytes retained across declarative encoding changes and serialization. */
  readonly byteValues: readonly Uint8Array[];
}

/** The singleton R NULL value. */
export interface RNull {
  readonly type: "null";
}

/** A generic R list used internally and by future language features. */
export interface RList extends RVectorBase {
  readonly type: "list";
  readonly values: readonly RValue[];
  /** Internal distinction matching R's compact automatic data-frame row names. */
  readonly automaticRowNames?: boolean;
}

/** A dotted-pair sequence kept distinct from ordinary vector/list storage. */
export interface RPairlist extends RVectorBase {
  readonly type: "pairlist";
  readonly values: readonly RValue[];
}

/** Any indexable one-dimensional R value supported by the runtime. */
export type RVector =
  | RLogicalVector
  | RIntegerVector
  | RDoubleVector
  | RComplexVector
  | RRawVector
  | RCharacterVector
  | RList;

/** A lexical environment with mutable bindings and an R-compatible replaceable parent link. */
export interface REnvironment {
  readonly type: "environment";
  readonly id: number;
  parent: REnvironment | null;
  /** Reference-semantics attributes; mutation is visible through every environment alias. */
  readonly attributes: Map<string, RValue>;
  /** Whether unordered binding enumeration follows hashed-environment insertion order. */
  readonly hashed: boolean;
  /** Environment locks prevent new bindings; binding locks prevent replacement or removal. */
  locked: boolean;
  readonly lockedBindings: Set<string>;
  readonly bindings: Map<string, RBinding>;
  /** How many leading bindings are the formals of the call that owns this frame. */
  formalCount: number;
}

/** A user-defined closure. */
export interface RClosure {
  readonly type: "closure";
  readonly parameters: readonly FunctionParameter[];
  readonly body: AstNode;
  readonly environment: REnvironment;
  readonly attributes: RAttributes;
}

/** A normalized, intentionally small formula value independent of parser internals. */
export interface RFormula {
  readonly type: "formula";
  /** Original normalized formula syntax for language-style indexing and replacement. */
  readonly expression?: Extract<AstNode, { readonly kind: "FormulaExpression" }>;
  readonly response?: string;
  readonly terms: readonly string[];
  readonly variables: readonly string[];
  readonly intercept: boolean;
  readonly environment: REnvironment | null;
  /** Ordinary formula attributes, including custom S3 subclasses used by source packages. */
  readonly attributes?: RAttributes;
}

/** An interned-style R name represented independently from JavaScript identifiers. */
export interface RSymbol {
  readonly type: "symbol";
  readonly name: string;
  /** Internal promise provenance retained by match.call(expand.dots = FALSE). */
  readonly capturedPromise?: RPromise;
}

/** A quoted normalized NativR expression. */
export interface RLanguage {
  readonly type: "language";
  readonly expression: AstNode;
  readonly attributes: RAttributes;
  /** A call-head tag is structural naming metadata, not an ordinary attribute. */
  readonly headTag?: string;
  /** Internal promise provenance retained by match.call(expand.dots = FALSE). */
  readonly capturedPromise?: RPromise;
}

/** An R expression vector containing unevaluated normalized syntax. */
export interface RExpression {
  readonly type: "expression";
  readonly values: readonly AstNode[];
  readonly length: number;
  readonly attributes: RAttributes;
}

/** Metadata-bearing sequences; expression syntax remains outside ordinary vector storage. */
export type RAttributedSequence = RVector | RPairlist | RExpression;

/** A browser-safe external pointer with a permanently null native address. */
export interface RExternalPointer {
  readonly type: "externalptr";
  protectedValue: RValue;
  tag: RValue;
  attributes: RAttributes;
}

/** A lazily evaluated, memoized argument. */
export interface RPromise {
  readonly type: "promise";
  readonly expression: AstNode | null;
  /** Substitution expression when observable call syntax differs from the supplied expression. */
  readonly sourceExpression?: AstNode;
  readonly environment: REnvironment;
  /** Internal package-data target used by browser-native LazyData bindings. */
  readonly packageData?: {
    readonly package: string;
    readonly dataset: string;
    /** Source data-resource basename when it differs from the public object name. */
    readonly resource?: string;
  };
  /** Whether this promise originated from an omitted actual argument. */
  readonly missing: boolean;
  /** Formal name at the origin of an argument missing without a default. */
  readonly missingName?: string;
  state: "unforced" | "forcing" | "forced";
  value: RValue | undefined;
}

/** A function-backed environment binding evaluated on every read and invoked on every write. */
export interface RActiveBinding {
  readonly type: "active-binding";
  readonly callable: RClosure | RBuiltin;
}

/** Lazily forwarded ellipsis arguments inside one closure frame. */
export interface RDots {
  readonly type: "dots";
  readonly arguments: readonly BuiltinCallArgument[];
}

/** One call argument passed to a registered builtin. */
export interface BuiltinCallArgument {
  readonly name?: string;
  readonly promise: RPromise;
}

/** Metadata used for capability reporting and compatibility review. */
export interface BuiltinMetadata {
  readonly compatibilityLevel: "api" | "shape" | "numeric" | "behavioral";
  readonly supportedArguments: readonly string[];
}

/** Data-only URL connection request delegated to an explicitly configured host. */
export interface RUrlRequest {
  readonly url: string;
  readonly method: "default" | "internal" | "libcurl" | "wininet";
  readonly headers: readonly { readonly name: string; readonly value: string }[];
}

/** Bounded response bytes returned by the URL connection host. */
export interface RUrlResult {
  readonly body: Uint8Array;
}

/** One explicit socket lifecycle operation delegated to an embedding host. */
export type RSocketRequest =
  | {
      readonly operation: "open";
      readonly sessionId: number;
      readonly connectionId: number;
      readonly host: string;
      readonly port: number;
      readonly server: boolean;
      readonly blocking: boolean;
      readonly open: string;
      readonly encoding: string;
      readonly timeoutSeconds: number;
      readonly options: readonly string[];
    }
  | {
      readonly operation: "read";
      readonly sessionId: number;
      readonly connectionId: number;
      readonly maxBytes: number;
    }
  | {
      readonly operation: "write";
      readonly sessionId: number;
      readonly connectionId: number;
      readonly bytes: Uint8Array;
    }
  | {
      readonly operation: "timeout";
      readonly sessionId: number;
      readonly connectionId: number;
      readonly timeoutSeconds: number;
    }
  | {
      readonly operation: "close";
      readonly sessionId: number;
      readonly connectionId: number;
    };

/** Bounded result of one host-owned socket operation. */
export interface RSocketResult {
  readonly body?: Uint8Array;
  readonly incomplete?: boolean;
}

/** Builtin execution kind. */
export type BuiltinKind = "regular" | "special" | "primitive";

/** Operations made available to a builtin for one call. */
export interface BuiltinInvocation {
  readonly arguments: readonly BuiltinCallArgument[];
  /** Generic name for a builtin selected through S3 dispatch. */
  readonly s3Generic?: string;
  readonly context: OperatorContext;
  readonly state: Map<string, unknown>;
  /** Stable positive identity for this evaluator session; it is not a host operating-system PID. */
  readonly sessionProcessId: number;
  memoryStatistics(reset: boolean, full: boolean): RuntimeMemoryStatistics;
  collectGarbage(reset: boolean, full: boolean): Promise<RuntimeMemoryStatistics>;
  quitSession(runLast: boolean): Promise<never>;
  registerEnvironmentFinalizer(
    environment: REnvironment,
    finalizer: RClosure,
    onExit: boolean,
  ): void;
  setResultVisibility(visibility: "visible" | "invisible"): void;
  /** Number of actual arguments supplied to the active closure, or undefined at top level. */
  currentArgumentCount(): number | undefined;
  force(binding: RBinding): Promise<RValue>;
  forceDetailed(promise: RPromise): Promise<{ readonly value: RValue; readonly visible: boolean }>;
  evaluateConditional(
    condition: RPromise | undefined,
    consequence: RPromise | undefined,
    alternative: RPromise | undefined,
  ): Promise<{ readonly value: RValue; readonly visible: boolean }>;
  returnFromCall(value: RPromise | undefined): Promise<never>;
  evaluateControl(
    name: "for" | "while" | "repeat" | "break" | "next" | "{",
  ): Promise<{ readonly value: RValue; readonly visible: boolean }>;
  /** Bound lazy formal in an explicitly modeled library frame. */
  functionArgument(name: string): RPromise | undefined;
  functionEnvironment(): REnvironment | undefined;
  invoke(
    callable: RValue,
    arguments_: readonly { readonly name?: string; readonly value: RValue }[],
    callerEnvironment?: REnvironment,
  ): Promise<RValue>;
  invokeDetailed(
    callable: RValue,
    arguments_: readonly { readonly name?: string; readonly value: RValue }[],
  ): Promise<{ readonly value: RValue; readonly visible: boolean }>;
  invokeLazy(
    callable: RValue,
    arguments_: readonly BuiltinCallArgument[],
    call?: CallExpressionNode,
    callerEnvironment?: REnvironment,
  ): Promise<RValue>;
  parse(source: string, maxExpressions?: number): ProgramNode;
  /** Retain partial syntax records without raising a syntax error before source mutation. */
  parseDetailed(source: string, maxExpressions?: number): RetainedParseResult;
  evaluate(value: RValue, environment: REnvironment): Promise<RValue>;
  evaluateDetailed(
    value: RValue,
    environment: REnvironment,
    options?: {
      readonly controlScope?: "evaluation";
      /** Owned AST body of the already active library closure; reuses that call's depth budget. */
      readonly functionBody?: true;
      /** Observable evaluator frame; the callable is executable, not a display-only placeholder. */
      readonly reflection?: { readonly callable: RBuiltin; readonly call?: CallExpressionNode };
    },
  ): Promise<{ readonly value: RValue; readonly visible: boolean }>;
  evaluateSource(
    value: RValue,
    environment: REnvironment,
  ): Promise<{ readonly value: RValue; readonly visible: boolean }>;
  assignBinding(environment: REnvironment, name: string, value: RValue): Promise<void>;
  /** Internal `$` extraction, after the caller has handled dispatch and argument syntax. */
  extractMember(target: RValue, name: string): Promise<RValue>;
  /** Run a data-frame operation, letting each classed column use its own methods. */
  runFrameProgram<T>(program: FrameProgram<T>): Promise<T>;
  /** Shared default `$<-` storage, after the caller has handled dispatch and argument syntax. */
  replaceMember(target: RValue, name: string | undefined, value: RValue): Promise<RValue>;
  /**
   * Signal a condition through the dynamically scoped handler stack. Returns true when a muffling
   * frame (suppressWarnings/suppressMessages semantics) consumed it; an exiting handler unwinds.
   */
  signalCondition(
    classes: readonly string[],
    condition: RValue,
    muffleRestart?: "muffleWarning" | "muffleMessage",
  ): Promise<boolean>;
  /** Signal a warning with a muffleWarning restart, then apply the options(warn) level. */
  signalWarning(condition: RValue, warning: RWarning): Promise<void>;
  /** Offer an error condition to the handler stack where it is raised, then throw it. */
  raiseCondition(condition: RList, message: string): Promise<never>;
  /** Evaluate with local calling handlers; the first handler is innermost. */
  withCallingHandlers<T>(
    handlers: readonly { readonly className: string; readonly handler: RValue }[],
    evaluate: () => Promise<T>,
  ): Promise<T>;
  /** Evaluate where raised errors are caught outside the handler stack, as try() does. */
  errorBarrier<T>(evaluate: () => Promise<T>): Promise<T>;
  /** Evaluate with named restarts; the first restart is found first. */
  withRestarts<T>(
    restarts: readonly {
      readonly name: string;
      readonly handler: RValue;
      readonly description: string;
    }[],
    evaluate: () => Promise<T>,
  ): Promise<
    | { readonly kind: "value"; readonly value: T }
    | { readonly kind: "restart"; readonly index: number; readonly arguments: readonly RValue[] }
  >;
  /** Established restart objects, innermost first, ending with the top-level abort restart. */
  computeRestarts(): readonly RValue[];
  /** Transfer control to a restart named by a string or given as a restart object. */
  invokeRestart(restart: RValue, values: readonly RValue[]): never;
  /**
   * Evaluate with a calling-handler frame that muffles conditions inheriting `kind` and any of
   * `classes`, after handlers established inside the evaluation have seen them.
   */
  muffleConditions<T>(
    kind: "warning" | "message",
    classes: readonly string[],
    evaluate: () => Promise<T>,
  ): Promise<T>;
  /**
   * Evaluate with a calling-handler frame that sees every condition reaching it, in signal order.
   * `observe` returns true to muffle the condition there; otherwise it continues outward.
   */
  observeConditions<T>(
    observe: (classes: readonly string[], condition: RValue) => boolean,
    evaluate: () => Promise<T>,
  ): Promise<T>;
  /** Capture one exiting condition while evaluating with ordered, dynamically scoped handlers. */
  captureCondition<T>(
    classes: readonly string[],
    evaluate: () => Promise<T>,
  ): Promise<
    | { readonly kind: "value"; readonly value: T }
    | { readonly kind: "condition"; readonly condition: RValue; readonly handlerIndex: number }
  >;
  configureOnExit(
    expression: AstNode | null,
    environment: REnvironment,
    add: boolean,
    after: boolean,
  ): void;
  isGlobalEnvironment(environment: REnvironment): boolean;
  currentEnvironment(): REnvironment;
  /** Owned closure whose frame evaluates this call, including a forced caller promise. */
  currentFunction(): RClosure | typeof R_NULL;
  parentFrame(offset: number): REnvironment;
  currentCall(): RLanguage | RNull;
  systemCall(which: number): RLanguage | RNull;
  systemFunction(which: number): RClosure | RBuiltin | RNull;
  systemFrameCount(): number;
  systemFrame(which: number, fromCurrentCall?: boolean): REnvironment;
  systemParent(generations: number): number;
  systemParents(): readonly number[];
  isInteractive(): boolean;
  hasSocketCapability(): boolean;
  readline(prompt: string): Promise<string>;
  urlRequest(request: RUrlRequest): Promise<RUrlResult>;
  socketRequest(request: RSocketRequest): Promise<RSocketResult>;
  systemCommand(request: RSystemCommandRequest): Promise<RSystemCommandResult>;
  nativeModules(): readonly RNativeModuleDefinition[];
  nativeCall(request: RNativeCallRequest): Promise<RValue>;
  searchPath(): readonly string[];
  attachSearchEnvironment(environment: REnvironment, name: string, position: number): REnvironment;
  detachSearchEnvironment(identifier: number | string): string;
  libraryPaths(): readonly string[];
  setLibraryPaths(paths: readonly string[]): void;
  searchEnvironment(identifier: number | string): REnvironment | undefined;
  /** First attached package search env when `environment` is .GlobalEnv; otherwise undefined. */
  attachedSearchParent(environment: REnvironment): REnvironment | undefined;
  environmentName(environment: REnvironment): string | undefined;
  loadPackage(
    name: string,
    attach: boolean,
    libraryPaths?: readonly string[],
  ): Promise<{
    readonly name: string;
    readonly version: string;
    readonly namespace: REnvironment;
  }>;
  detachPackage(entry: string, force: boolean): Promise<void>;
  unloadNamespace(name: string, warnOnFailure: boolean): Promise<void>;
  installedPackageVersion(name: string, libraryPaths?: readonly string[]): string | undefined;
  installedPackageDescription(
    name: string,
    libraryPaths?: readonly string[],
  ):
    | {
        readonly fields: readonly { readonly name: string; readonly value: string }[];
        readonly file: string;
      }
    | undefined;
  installedPackageNames(libraryPaths?: readonly string[]): readonly string[];
  isNamespaceLoaded(name: string): boolean;
  loadedNamespaces(): readonly string[];
  namespaceEnvironment(name: string): REnvironment | undefined;
  namespaceExports(name: string): Promise<readonly string[]>;
  namespaceName(environment: REnvironment): string | undefined;
  namespaceBinding(name: string, binding: string): Promise<RValue | undefined>;
  packageResourcePath(
    name: string,
    path: string,
    libraryPaths?: readonly string[],
  ): string | undefined;
  packageDatasetMappings(
    name: string,
  ): readonly { readonly name: string; readonly resource: string }[];
  packageResourcePaths(name: string, prefix: string): readonly string[] | undefined;
  packageFile(path: string):
    | {
        readonly encoding: "text" | "base64";
        readonly data: string;
        readonly textEncoding: "utf8" | "latin1";
      }
    | undefined;
  packageName(environment: REnvironment): string | undefined;
  globalEnvironment(): REnvironment;
  baseEnvironment(): REnvironment;
  emptyEnvironment(): REnvironment;
  matchCall(
    expandDots: boolean,
    definition?: RValue,
    call?: RValue,
  ): RLanguage | Promise<RLanguage>;
  matchBuiltinCall(parameters: readonly string[], expandDots: boolean): RLanguage;
  callerFormalDefault(name: string): Promise<RValue | undefined>;
  define(name: string, value: RValue): void;
  registerS3Method(
    generic: string,
    className: string,
    method: RValue,
    environment: REnvironment,
  ): Promise<void>;
  /** Enforce observed direct UseMethod restrictions in loops and interpreted closures. */
  assertUseMethodContext(): void;
  dispatchS3(generic: string, object?: RValue): Promise<RValue>;
  dispatchS3IfPresent(
    generic: string,
    object: RValue,
    arguments_: readonly BuiltinCallArgument[],
    includeDefault?: boolean,
    /** Negative indices preserve the original actuals, including an empty argument list. */
    argumentIndex?: number,
    group?: string,
    lookupEnvironment?: REnvironment,
    defaultOnly?: boolean,
    /** Observable call for a modeled library forwarding operation. */
    dispatchCall?: CallExpressionNode,
  ): Promise<RValue | undefined>;
  nextMethod(
    generic?: string,
    object?: RValue,
    extraArguments?: readonly BuiltinCallArgument[],
    /** New values that the method gave its formals. They reach the actuals those formals matched. */
    reassigned?: ReadonlyMap<string, RValue>,
  ): Promise<RValue>;
}

/** One row of browser-owned memory statistics exposed through base::gc(). */
export interface RuntimeMemoryAreaStatistics {
  readonly used: number;
  readonly trigger: number;
  readonly maxUsed: number;
}

/** A deterministic census of the runtime-owned R graph, never the host JavaScript heap. */
export interface RuntimeMemoryStatistics {
  readonly nodeCells: RuntimeMemoryAreaStatistics;
  readonly vectorCells: RuntimeMemoryAreaStatistics;
  readonly collection: number;
  readonly fullCollections: number;
  readonly level: 0 | 2;
}

/** One independently registered base-language builtin. */
export interface BuiltinDefinition {
  readonly package: string;
  readonly name: string;
  readonly kind: BuiltinKind;
  /** Special primitives such as extraction can expand ellipsis while retaining lazy arguments. */
  readonly expandDots?: boolean;
  /** Primitives that evaluate every argument before matching, so an empty one is an error. */
  readonly evaluatesArguments?: boolean;
  /** Standard control kernel that syntax may enter after ordinary callable lookup. */
  readonly controlSyntax?: "if" | "return" | "for" | "while" | "repeat" | "break" | "next" | "{";
  /** Execute an independently modeled library closure with observable formals and control scope. */
  readonly reflectiveFrame?: boolean;
  /** Use ordinary UseMethod class search for this modeled closure generic's own name. */
  readonly s3ClassPolicy?: "use-method";
  /** Unknown observable args() signature, distinct from an empty formal list. */
  readonly argumentSignature?: "unknown";
  /** Optional R-level formals for builtins that model an ordinary closure. */
  readonly formals?: readonly FunctionParameter[];
  /** Optional R-level body for a regular builtin that models an ordinary closure. */
  readonly body?: AstNode;
  readonly resultVisibility?: "visible" | "invisible";
  /** Optional attributes installed on the first-class builtin function value. */
  readonly attributes?: RAttributes;
  readonly metadata: BuiltinMetadata;
  /** Primitive implementation used only after NextMethod exhausts the S3 chain. */
  readonly s3DefaultImplementation?: BuiltinDefinition["implementation"];
  /** Private namespace methods need not be attached or exported to dispatch. */
  readonly exported?: boolean;
  readonly s3Method?: { readonly generic: string; readonly className: string };
  /**
   * Replacement methods only. The call by which this method would reach the default, when the
   * default gives the same result for these actuals. Undefined means that the method has to run.
   */
  readonly s3DefaultCall?: (
    arguments_: readonly BuiltinCallArgument[],
  ) => CallExpressionNode | undefined;
  implementation(invocation: BuiltinInvocation): RValue | Promise<RValue>;
}

/** A builtin installed as a first-class runtime value. */
export interface RBuiltin {
  readonly type: "builtin";
  readonly definition: BuiltinDefinition;
  /** Optional attributes on a first-class builtin function object. */
  readonly attributes?: RAttributes;
}

/** A function object whose GNU R-style debugging bits belong to the evaluator session. */
export type RDebuggableFunction = RClosure | RBuiltin;

/** Browser-safe metadata retained when debug() or debugonce() marks a function object. */
export interface RFunctionDebugMetadata {
  readonly text: RValue;
  readonly condition: RValue;
}

export interface RFunctionTraceMetadata {
  readonly entry?: AstNode;
  readonly exit?: AstNode;
  readonly print: boolean;
}

/** Object-identity registries keep shared closure references in sync without mutating values. */
export interface RFunctionDebugRegistry {
  readonly persistent: WeakMap<RDebuggableFunction, RFunctionDebugMetadata>;
  readonly once: WeakMap<RDebuggableFunction, RFunctionDebugMetadata>;
  readonly traces: WeakMap<RDebuggableFunction, RFunctionTraceMetadata>;
}

/** A cancellation flag shared by evaluator and reference operators. */
export interface CancellationToken {
  readonly cancelled: boolean;
}

/** Configurable safety limits for one runtime session. */
export interface RuntimeLimits {
  readonly maxSteps: number;
  readonly maxCallDepth: number;
  readonly maxVectorLength: number;
  /** Cumulative vector elements allocated during one evaluation. */
  readonly maxAllocatedElements: number;
  readonly maxOutputBytes: number;
  /** Aggregate decoded bytes admitted from immutable package resources. */
  readonly maxPackageResourceBytes: number;
}

/** A structured warning collected in evaluation order. */
export interface RWarning {
  readonly code: string;
  readonly message: string;
  readonly span?: SourceSpan;
  readonly call?: string;
  readonly classes?: readonly string[];
  /** Original condition when a warning was raised through warning(condition). */
  readonly condition?: RValue;
}

/** Text emitted by an evaluation without depending on a host console. */
export interface ROutput {
  readonly stream: "stdout" | "stderr" | "message";
  readonly text: string;
}

/** One explicit stream redirection requested by system2(). */
export type RSystemCommandRedirection =
  | { readonly mode: "console" | "capture" | "discard" }
  | { readonly mode: "file"; readonly path: string };

interface RSystemCommandRequestBase {
  readonly command: string;
  readonly intern: boolean;
  readonly ignoreStdout: boolean;
  readonly ignoreStderr: boolean;
  readonly wait: boolean;
  readonly input: readonly string[] | null;
  readonly inputText: string | null;
  readonly showOutputOnConsole: boolean;
  readonly minimized: boolean;
  readonly invisible: boolean;
  readonly timeoutSeconds: number;
  readonly receiveConsoleSignals: boolean;
}

/** One explicit system(), system2(), or pipe() request to an embedding host command policy. */
export type RSystemCommandRequest =
  | (RSystemCommandRequestBase & { readonly operation: "system" | "pipe" })
  | (RSystemCommandRequestBase & {
      readonly operation: "system2";
      /** Additional command elements accepted by GNU R, followed by args in their original order. */
      readonly commandElements: readonly string[];
      /** Argument fragments as supplied to system2(); callers quote shell-sensitive values with shQuote(). */
      readonly args: readonly string[];
      /** Portable NAME=value entries supplied through system2(env=). */
      readonly environment: readonly string[];
      readonly stdinPath: string | null;
      readonly stdout: RSystemCommandRedirection;
      readonly stderr: RSystemCommandRedirection;
    });

/** Sanitized command outcome supplied by an embedding host. */
export interface RSystemCommandResult {
  readonly status: number;
  readonly stdout?: string;
  readonly stderr?: string;
  readonly errorMessage?: string;
  readonly failedToStart?: boolean;
  readonly timedOut?: boolean;
}

/** One registered routine exposed by a browser-owned native module adapter. */
export interface RNativeRoutineDefinition {
  readonly name: string;
  /** Null means that the adapter accepts a variable number of arguments. */
  readonly numParameters: number | null;
}

/** Cloneable metadata for one explicitly registered Wasm/native package module. */
export interface RNativeModuleDefinition {
  readonly name: string;
  readonly path: string;
  readonly dynamicLookup: boolean;
  readonly forceSymbols: boolean;
  readonly routines: readonly RNativeRoutineDefinition[];
}

/** One resolved .Call invocation crossing the explicit native adapter seam. */
export interface RNativeCallRequest {
  readonly module: string;
  readonly routine: string;
  readonly arguments: readonly RValue[];
}

/** One character-formatted column sent to a host data viewer. */
export interface RDataViewColumn {
  readonly name: string;
  readonly values: readonly string[];
}

/** Spreadsheet-style data emitted without depending on a DOM or desktop viewer. */
export interface RDataViewEvent {
  readonly title: string;
  readonly columns: readonly RDataViewColumn[];
  readonly rowNames?: readonly string[];
}

/** One browser-navigation request emitted for an explicit host decision. */
export type RBrowseEvent =
  | {
      readonly kind: "url";
      readonly url: string;
    }
  | {
      readonly kind: "file";
      /** Canonical browser-memory path retained for diagnostics and filenames. */
      readonly url: string;
      readonly mimeType: string;
      /** Immutable snapshot of the virtual file at evaluation time. */
      readonly bytes: Uint8Array;
    };

/** One resolved, device-independent line segment. */
export interface RGraphicsSegment {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  /** CSS-compatible #RRGGBBAA color resolved before crossing the host boundary. */
  readonly color: string;
  /** A normalized R line-type pattern: solid or an even-length hexadecimal dash sequence. */
  readonly lineType: string;
  readonly lineWidth: number;
  /** Resolved R `lend` style for the open segment endpoints. */
  readonly lineCap?: "round" | "butt" | "square";
}

/** One resolved point symbol sent to a browser graphics host. */
export interface RGraphicsPoint {
  readonly x: number;
  readonly y: number;
  /** An R plotting-symbol code or one literal Unicode character. */
  readonly symbol: number | string;
  /** CSS-compatible #RRGGBBAA border/text color resolved before crossing the host boundary. */
  readonly color: string;
  /** CSS-compatible #RRGGBBAA fill color for symbols 21 through 25. */
  readonly fill: string;
  /** Device-independent `cex` multiplier interpreted by the browser renderer. */
  readonly size: number;
  readonly lineWidth: number;
}

/** One resolved text label sent to a browser graphics host. */
export interface RGraphicsText {
  readonly x: number;
  readonly y: number;
  readonly label: string;
  /** CSS-compatible #RRGGBBAA color resolved before crossing the host boundary. */
  readonly color: string;
  /** Device-independent `cex` multiplier interpreted by the browser renderer. */
  readonly size: number;
  /** R's plain, bold, italic, or bold-italic font face code. */
  readonly font: 1 | 2 | 3 | 4;
  readonly family: string;
  /** Counter-clockwise rotation in degrees. */
  readonly rotation: number;
  readonly horizontalAdjustment: number;
  readonly verticalAdjustment: number;
  readonly position?: 1 | 2 | 3 | 4;
  /** Character-width offset used when `position` is present. */
  readonly offset: number;
}

/** One resolved closed polygon sent to a browser graphics host. */
export interface RGraphicsPolygon {
  readonly x: readonly number[];
  readonly y: readonly number[];
  /** CSS-compatible #RRGGBBAA solid fill color. */
  readonly fill: string;
  /** CSS-compatible #RRGGBBAA border color. */
  readonly border: string;
  /** A normalized R line-type pattern, including `blank`. */
  readonly lineType: string;
  readonly lineWidth: number;
  readonly fillRule: "nonzero" | "evenodd";
  /** Optional line-density shading, expressed in physical lines per inch. */
  readonly hatch?: {
    /** CSS-compatible #RRGGBBAA hatch-line color. */
    readonly color: string;
    readonly density: number;
    /** Counter-clockwise line angle in degrees. */
    readonly angle: number;
  };
}

/** One resolved box-and-whisker group sent to a browser graphics host. */
export interface RGraphicsBoxplotGroup {
  readonly label: string;
  readonly center: number;
  readonly width: number;
  readonly stats: readonly [number, number, number, number, number];
  readonly confidence: readonly [number, number];
  readonly outliers: readonly number[];
  readonly border: string;
  readonly fill: string;
  readonly lineType: string;
  readonly lineWidth: number;
}

/** One resolved legend row sent to a browser graphics host. */
export interface RGraphicsLegendEntry {
  readonly label: string;
  readonly textColor: string;
  readonly color: string;
  readonly fill?: string;
  readonly border?: string;
  readonly lineType?: string;
  readonly lineWidth?: number;
  readonly pointSymbol?: string;
}

/** A device-independent legend anchor. */
export type RGraphicsLegendPosition =
  | {
      readonly kind: "keyword";
      readonly value:
        | "bottomright"
        | "bottom"
        | "bottomleft"
        | "left"
        | "topleft"
        | "top"
        | "topright"
        | "right"
        | "center";
      readonly inset: readonly [number, number];
    }
  | {
      readonly kind: "coordinates";
      readonly x: number;
      readonly y: number;
      readonly xJust: number;
      readonly yJust: number;
    };

/** Device-independent graphics commands collected for a browser host. */
export type RGraphicsEvent =
  | { readonly kind: "new-page" }
  | {
      readonly kind: "window";
      readonly xlim: readonly [number, number];
      readonly ylim: readonly [number, number];
      /** Optional normalized device region: left, right, bottom, top. */
      readonly viewport?: readonly [number, number, number, number];
    }
  | {
      readonly kind: "raster";
      readonly rgba: Uint8Array;
      readonly width: number;
      readonly height: number;
      readonly xleft: number;
      readonly ybottom: number;
      readonly xright: number;
      readonly ytop: number;
      readonly angle: number;
      readonly interpolate: boolean;
    }
  | {
      readonly kind: "segments";
      readonly segments: readonly RGraphicsSegment[];
    }
  | {
      readonly kind: "points";
      readonly points: readonly RGraphicsPoint[];
    }
  | {
      readonly kind: "text";
      readonly labels: readonly RGraphicsText[];
    }
  | {
      readonly kind: "polygon";
      readonly polygons: readonly RGraphicsPolygon[];
    }
  | {
      readonly kind: "box";
      readonly edges: readonly ("top" | "right" | "bottom" | "left")[];
      /** CSS-compatible #RRGGBBAA color resolved before crossing the host boundary. */
      readonly color: string;
      /** A normalized R line-type pattern: solid or an even-length hexadecimal dash sequence. */
      readonly lineType: string;
      readonly lineWidth: number;
    }
  | {
      readonly kind: "boxplot";
      readonly horizontal: boolean;
      readonly notch: boolean;
      readonly groups: readonly RGraphicsBoxplotGroup[];
    }
  | {
      readonly kind: "legend";
      readonly position: RGraphicsLegendPosition;
      readonly entries: readonly RGraphicsLegendEntry[];
      readonly box: boolean;
      readonly background: string;
      readonly columns: number;
      readonly cex: number;
      readonly textAdjustment: readonly [number, number];
      readonly title?: string;
    };

/** Binary64 elementary functions with one argument (RFC-0007). */
export type ElementaryUnaryFunction =
  | "exp"
  | "expm1"
  | "log"
  | "log1p"
  | "log2"
  | "log10"
  | "sin"
  | "cos"
  | "tan"
  | "asin"
  | "acos"
  | "atan"
  | "sinh"
  | "cosh"
  | "tanh"
  | "asinh"
  | "acosh"
  | "atanh"
  | "cbrt";
/** Binary64 elementary functions with two arguments (RFC-0007). */
export type ElementaryBinaryFunction = "pow" | "atan2" | "hypot";

/**
 * Per-session elementary functions. "correctly-rounded" sessions use the pinned RFC-0007 module
 * and compute identical bits in every engine; "host" sessions use the engine's Math object.
 */
export interface ElementaryMath {
  readonly backend: "correctly-rounded" | "host";
  unary(name: ElementaryUnaryFunction, x: number): number;
  binary(name: ElementaryBinaryFunction, x: number, y: number): number;
}

/** The engine's Math functions; used when a session has no correctly rounded module. */
export const HOST_ELEMENTARY_MATH: ElementaryMath = Object.freeze({
  backend: "host" as const,
  unary: (name: ElementaryUnaryFunction, x: number) => Math[name](x),
  binary: (name: ElementaryBinaryFunction, x: number, y: number) =>
    name === "pow" ? x ** y : Math[name](x, y),
});

/** Context exposed to deterministic computational operators. */
export interface OperatorContext {
  readonly limits: RuntimeLimits;
  readonly cancellation: CancellationToken;
  /** This session's elementary functions (RFC-0007). */
  readonly math: ElementaryMath;
  /** How numbers become text under the session's options. */
  characterFormat(): CharacterFormat;
  /** Record a deferred warning; pass signalled when handlers already observed its condition. */
  warn(warning: RWarning, signalled?: boolean): void;
  beginWarningCapture(): void;
  endWarningCapture(): readonly RWarning[];
  writeOutput(output: ROutput): void;
  beginOutputCapture(streams: readonly ROutput["stream"][]): void;
  endOutputCapture(): readonly ROutput[];
  writeDataView(event: RDataViewEvent): void;
  writeBrowse(event: RBrowseEvent): void;
  writeGraphics(event: RGraphicsEvent): void;
  pushInterruptMode(mode: "suspend" | "allow"): void;
  popInterruptMode(): void;
  configureTimeLimit(cpuSeconds: number, elapsedSeconds: number, transient: boolean): void;
  checkpoint(cost?: number): void;
  /**
   * Run synchronous storage work without counting its elements as steps. The caller counts the
   * whole operation, and allocation, time and cancellation limits still apply inside it.
   */
  withoutSteps<T>(work: () => T): T;
  allocate(elements: number): void;
}

/** Session-owned seam for routing output before it reaches one evaluation's public result. */
export interface RuntimeOutputRouter {
  /** Return true when the event should also remain visible to the embedding host. */
  routeOutput(output: ROutput, limits: RuntimeLimits): boolean;
}

/** Session-state slot shared by the evaluator and output-routing base builtins such as sink(). */
export const OUTPUT_ROUTER_STATE_KEY = "runtime.outputRouter";

/** Resolve a structurally valid session output router without coupling runtime to base. */
export function runtimeOutputRouter(
  state: ReadonlyMap<string, unknown>,
): RuntimeOutputRouter | undefined {
  return state.get(OUTPUT_ROUTER_STATE_KEY) as RuntimeOutputRouter | undefined;
}

/** Session-state slot shared by package lifecycle execution and hook registration. */
export const USER_HOOKS_STATE_KEY = "base.hooks";

/** Session-state slot shared by the evaluator and the base condition builtins. */
export const GLOBAL_CALLING_HANDLERS_STATE_KEY = "runtime.globalCallingHandlers";

/** Dynamically scoped calling-handler frames installed by base::withCallingHandlers(). */
export const DYNAMIC_CALLING_HANDLERS_STATE_KEY = "runtime.dynamicCallingHandlers";

/** Monotonic sequence shared by dynamically interleaved calling and exiting handlers. */
export const CONDITION_HANDLER_SEQUENCE_STATE_KEY = "runtime.conditionHandlerSequence";

/** Session-owned stack used by withRestarts(), warning(), and message(). */
export const RESTART_STACK_STATE_KEY = "runtime.restartStack";

/** Monotonic identity for restart frames. */
export const RESTART_FRAME_COUNTER_STATE_KEY = "runtime.restartFrameCounter";

/** Dynamically scoped exiting-handler frames installed by tryCatch(). */
export const EXITING_HANDLER_STACK_STATE_KEY = "runtime.exitingConditionHandlers";

/** One dynamically scoped restart frame shared across runtime and Base builtins. */
export interface RestartFrame {
  readonly id: number;
  readonly names: ReadonlySet<string>;
}

/** Non-local transfer raised by invokeRestart(). */
export class RestartJump extends Error {
  public constructor(
    public readonly frameId: number,
    public readonly restartName: string,
    public readonly arguments_: readonly { readonly name?: string; readonly value: RValue }[],
  ) {
    super(`invokeRestart(${JSON.stringify(restartName)})`);
    this.name = "RestartJump";
  }
}

/** One tryCatch() frame containing already evaluated condition handlers. */
export interface ExitingConditionHandlerFrame {
  readonly id: number;
  readonly handlers: readonly BuiltinCallArgument[];
}

/** Non-local transfer from a signalled condition to its selected tryCatch() frame. */
export class ExitingHandlerJump extends Error {
  public constructor(
    public readonly frameId: number,
    public readonly value: RValue,
  ) {
    super("condition handled by tryCatch()");
    this.name = "ExitingHandlerJump";
  }
}

/** Session-state slot shared by the evaluator and the base debugging builtins. */
export const FUNCTION_DEBUG_STATE_KEY = "runtime.functionDebug";

/** Return the session-owned function-debug registry, creating it on first use. */
export function functionDebugRegistry(state: Map<string, unknown>): RFunctionDebugRegistry {
  const existing = state.get(FUNCTION_DEBUG_STATE_KEY);
  if (isFunctionDebugRegistry(existing)) return existing;
  const created: RFunctionDebugRegistry = {
    persistent: new WeakMap(),
    once: new WeakMap(),
    traces: new WeakMap(),
  };
  state.set(FUNCTION_DEBUG_STATE_KEY, created);
  return created;
}

function isFunctionDebugRegistry(value: unknown): value is RFunctionDebugRegistry {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<RFunctionDebugRegistry>;
  return (
    candidate.persistent instanceof WeakMap &&
    candidate.once instanceof WeakMap &&
    candidate.traces instanceof WeakMap
  );
}

/** Replaceable arithmetic seam implemented by the JavaScript reference backend. */
export interface RuntimeOperators {
  unary(context: OperatorContext, operator: string, value: RValue): RValue;
  binary(
    context: OperatorContext,
    operator: string,
    left: RValue,
    right: RValue,
    warningCall?: string,
  ): RValue;
}

/** All ordinary runtime values. Promises appear only in bindings and call frames. */
export type RValue =
  | RNull
  | RLogicalVector
  | RIntegerVector
  | RDoubleVector
  | RComplexVector
  | RRawVector
  | RCharacterVector
  | RList
  | RPairlist
  | RFormula
  | RSymbol
  | RLanguage
  | RExpression
  | RExternalPointer
  | REnvironment
  | RClosure
  | RDots
  | RBuiltin;

/** An environment binding is an ordinary value, lazy promise, or function-backed active binding. */
export type RBinding = RValue | RPromise | RActiveBinding;

/** The R NULL singleton. */
export const R_NULL: RNull = Object.freeze({ type: "null" });

const EMPTY_ATTRIBUTES: RAttributes = new Map();

/** Preserve call metadata without turning executable nested syntax into a constant value. */
export function languageValue(
  expression: AstNode,
  attributes?: RAttributes,
  headTag?: string,
): RLanguage {
  const retained = languageSyntaxMetadata(expression);
  const ordinary =
    attributes === undefined ? (retained?.attributes ?? EMPTY_ATTRIBUTES) : new Map(attributes);
  const tag = headTag === undefined ? retained?.headTag : headTag === "" ? undefined : headTag;
  return {
    type: "language",
    expression: withLanguageSyntaxMetadata(expression, {
      attributes: ordinary,
      ...(tag === undefined ? {} : { headTag: tag }),
      ...(retained?.functionSourceCellAbsent === true ? { functionSourceCellAbsent: true } : {}),
      ...(retained?.functionSourceCell === undefined
        ? {}
        : { functionSourceCell: retained.functionSourceCell }),
    }),
    attributes: ordinary,
    ...(tag === undefined ? {} : { headTag: tag }),
  };
}

/** Construct expression storage without evaluating or copying its embedded values. */
export function expressionValue(
  values: readonly AstNode[],
  attributes: RAttributes = EMPTY_ATTRIBUTES,
): RExpression {
  const nodes = Object.freeze([...values]);
  return {
    type: "expression",
    values: nodes,
    length: nodes.length,
    attributes: new Map(attributes),
  };
}

/** Read the general attribute map carried by supported attributed runtime objects. */
export function objectAttributes(value: RValue): RAttributes | undefined {
  if (
    isVector(value) ||
    value.type === "pairlist" ||
    value.type === "expression" ||
    value.type === "language" ||
    value.type === "environment" ||
    value.type === "closure" ||
    value.type === "builtin" ||
    value.type === "externalptr" ||
    value.type === "formula"
  ) {
    return value.attributes ?? EMPTY_ATTRIBUTES;
  }
  return undefined;
}

/** Read validated explicit class names from any supported attributed runtime object. */
export function objectClasses(value: RValue): readonly string[] | undefined {
  const classes = objectAttributes(value)?.get("class");
  if (classes === undefined) return undefined;
  if (classes.type !== "character" || classes.missing !== undefined) {
    throw new RTypeMismatchError("NRT3009", "The class attribute is malformed.");
  }
  return classes.values;
}

/** Construct and validate an immutable logical vector. */
export function logicalVector(
  values: ArrayLike<number | boolean>,
  missing?: ArrayLike<number>,
): RLogicalVector {
  const storage = Uint8Array.from(values, (value) => (value === true || value === 1 ? 1 : 0));
  return withMask({ type: "logical", values: storage, length: storage.length }, missing);
}

/** Construct and validate an immutable integer vector. */
export function integerVector(
  values: ArrayLike<number>,
  missing?: ArrayLike<number>,
): RIntegerVector {
  const storage = Int32Array.from(values);
  return withMask({ type: "integer", values: storage, length: storage.length }, missing);
}

/** Construct and validate an immutable double vector. */
export function doubleVector(
  values: ArrayLike<number>,
  missing?: ArrayLike<number>,
): RDoubleVector {
  const storage = Float64Array.from(values);
  return withMask({ type: "double", values: storage, length: storage.length }, missing);
}

/** Construct and validate an immutable complex vector. */
export function complexVector(
  real: ArrayLike<number>,
  imaginary: ArrayLike<number>,
  missing?: ArrayLike<number>,
): RComplexVector {
  const realStorage = Float64Array.from(real);
  const imaginaryStorage = Float64Array.from(imaginary);
  if (realStorage.length !== imaginaryStorage.length) {
    throw new RTypeMismatchError("NRT3012", "Complex real and imaginary arrays must match.");
  }
  return withMask(
    {
      type: "complex",
      real: realStorage,
      imaginary: imaginaryStorage,
      length: realStorage.length,
    },
    missing,
  );
}

/** Construct an immutable raw byte vector. */
export function rawVector(values: ArrayLike<number>): RRawVector {
  const storage = Uint8Array.from(values);
  return { type: "raw", values: storage, length: storage.length, attributes: EMPTY_ATTRIBUTES };
}

/** Construct and validate an immutable character vector. */
export function characterLiteralValue(node: StringLiteralNode): RCharacterVector {
  return characterVector(
    [node.value],
    undefined,
    node.encoding === undefined ? undefined : [node.encoding],
    node.bytes === undefined ? undefined : [Uint8Array.from(node.bytes)],
  );
}

/** Construct and validate an immutable character vector. */
export function characterVector(
  values: readonly string[],
  missing?: ArrayLike<number>,
  encodings?: readonly RCharacterEncoding[],
  byteValues?: readonly Uint8Array[],
): RCharacterVector {
  const storage = Object.freeze([...values]);
  if (encodings !== undefined && encodings.length !== storage.length) {
    throw new RTypeMismatchError("NRT3013", "Character encodings must match vector length.", {
      details: { vectorLength: storage.length, encodingLength: encodings.length },
    });
  }
  if (byteValues !== undefined && byteValues.length !== storage.length) {
    throw new RTypeMismatchError("NRT3013", "Character byte values must match vector length.", {
      details: { vectorLength: storage.length, byteValueLength: byteValues.length },
    });
  }
  const mask =
    missing === undefined ? undefined : Uint8Array.from(missing, (value) => (value ? 1 : 0));
  if (mask !== undefined && mask.length !== storage.length) {
    throw new RTypeMismatchError("NRT3001", "A missing mask must match vector length.", {
      details: { vectorLength: storage.length, maskLength: mask.length },
    });
  }
  const marks = Object.freeze(
    storage.map((value, index): RCharacterEncoding => {
      if (mask?.[index] === 1 || isAsciiString(value)) return "unknown";
      return encodings?.[index] ?? "UTF-8";
    }),
  );
  const bytes = Object.freeze(
    storage.map((value, index) => {
      if (mask?.[index] === 1) return new Uint8Array();
      const supplied = byteValues?.[index];
      if (supplied !== undefined) return Uint8Array.from(supplied);
      return characterBytesFromValue(value, marks[index] ?? "unknown");
    }),
  );
  return {
    type: "character",
    values: storage,
    encodings: marks,
    byteValues: bytes,
    length: storage.length,
    ...(mask === undefined ? {} : { missing: mask }),
    attributes: EMPTY_ATTRIBUTES,
  };
}

/** Read one canonical declared encoding mark. */
export function characterEncodingAt(value: RCharacterVector, index: number): RCharacterEncoding {
  return value.encodings[index] ?? "unknown";
}

/** Return a defensive copy of one string's exact encoded bytes. */
export function characterBytesAt(value: RCharacterVector, index: number): Uint8Array {
  return Uint8Array.from(value.byteValues[index] ?? new Uint8Array());
}

/** Encode one semantic string under the browser runtime's owned UTF-8/single-byte model. */
export function characterBytesFromValue(
  value: string,
  encoding: RCharacterEncoding = "unknown",
): Uint8Array {
  if (encoding === "latin1" || encoding === "bytes") return encodeSingleByteString(value);
  const Encoder = (
    globalThis as unknown as {
      readonly TextEncoder: new () => { readonly encode: (input: string) => Uint8Array };
    }
  ).TextEncoder;
  return new Encoder().encode(value);
}

/** Interpret exact bytes under one of R's declared encoding marks in the browser's UTF-8 locale. */
export function characterValueFromBytes(bytes: Uint8Array, encoding: RCharacterEncoding): string {
  if (encoding === "latin1" || encoding === "bytes") {
    let output = "";
    for (let offset = 0; offset < bytes.length; offset += 8_192) {
      output += String.fromCodePoint(...bytes.subarray(offset, offset + 8_192));
    }
    return output;
  }
  const Decoder = (
    globalThis as unknown as {
      readonly TextDecoder: new (
        label: string,
        options: { readonly fatal: boolean },
      ) => { readonly decode: (input: Uint8Array) => string };
    }
  ).TextDecoder;
  return new Decoder("utf-8", { fatal: false }).decode(bytes);
}

function isAsciiString(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    if (value.charCodeAt(index) > 0x7f) return false;
  }
  return true;
}

function encodeSingleByteString(value: string): Uint8Array {
  return Uint8Array.from(Array.from(value, (character) => character.codePointAt(0) ?? 0));
}

/** Construct an immutable R list with optional exact element names. */
export function listValue(values: readonly RValue[], names?: readonly string[]): RList {
  const list: RList = {
    type: "list",
    values: Object.freeze([...values]),
    length: values.length,
    attributes: EMPTY_ATTRIBUTES,
  };
  return names === undefined ? list : withNames(list, names);
}

/** Browser-owned R.version value for the runtime's pinned compatibility target. */
export function rVersionValue(): RList {
  const entries = [
    ["platform", "wasm32-unknown-browser"],
    ["arch", "nativr"],
    ["os", "browser"],
    ["system", "wasm32, browser"],
    ["status", ""],
    ["major", "4"],
    ["minor", "6.1"],
    ["year", "2026"],
    ["month", "06"],
    ["day", "24"],
    ["svn rev", ""],
    ["language", "R"],
    ["version.string", "R version 4.6.1 (NativR browser runtime)"],
    ["nickname", "Happy Hop"],
  ] as const;
  return withClasses(
    listValue(
      entries.map(([, value]) => characterVector([value])),
      entries.map(([name]) => name),
    ),
    ["simple.list"],
  );
}

/** Construct an immutable pairlist with optional exact tag names. */
export function pairlistValue(values: readonly RValue[], names?: readonly string[]): RPairlist {
  const pairlist: RPairlist = {
    type: "pairlist",
    values: Object.freeze([...values]),
    length: values.length,
    attributes: EMPTY_ATTRIBUTES,
  };
  return names === undefined ? pairlist : withNames(pairlist, names);
}

/** Construct the documented data-frame subset as a named list of equal-length columns. */
export function dataFrameValue(
  columns: readonly (RVector | RExpression)[],
  names: readonly string[],
  rowNames: readonly string[] | RList,
  automaticRowNames = false,
): RList {
  const list = listValue(columns, names);
  const attributes = new Map(list.attributes);
  attributes.set("class", characterVector(["data.frame"]));
  // Column-only operations retain the source labels, including compact and integer rows.
  if ("type" in rowNames) {
    const stored = rowNames.attributes.get("row.names");
    if (!isDataFrame(rowNames) || stored === undefined)
      throw new RTypeMismatchError("NRT3007", "Expected a data frame as the row-name source.");
    attributes.set("row.names", stored);
    return { ...list, attributes, automaticRowNames: rowNames.automaticRowNames ?? false };
  }
  attributes.set("row.names", characterVector(rowNames));
  return { ...list, attributes, automaticRowNames };
}

/** Undefined denotes a real NA level, independently of a missing integer code. */
export type RFactorLevel = string | undefined;

/** Construct character values from labels with explicit missing slots. */
export function optionalCharacterVector(values: readonly (string | undefined)[]): RCharacterVector {
  return characterVector(
    values.map((value) => value ?? ""),
    values.some((value) => value === undefined)
      ? values.map((value) => (value === undefined ? 1 : 0))
      : undefined,
  );
}

/** Construct an integer factor with exact levels and optional ordering. */
export function factorValue(
  codes: ArrayLike<number>,
  levels: readonly RFactorLevel[],
  missing?: ArrayLike<number>,
  ordered = false,
): RIntegerVector {
  const value = integerVector(codes, missing);
  const attributes = new Map(value.attributes);
  attributes.set("levels", optionalCharacterVector(levels));
  attributes.set("class", characterVector(ordered ? ["ordered", "factor"] : ["factor"]));
  return { ...value, attributes };
}

/** Return true when a vector element is an explicit R missing value. */
export function isMissing(value: RVectorBase, index: number): boolean {
  return value.missing?.[index] === 1;
}

/** Return true for atomic vector values. */
export function isAtomic(
  value: RValue,
): value is
  RLogicalVector | RIntegerVector | RDoubleVector | RComplexVector | RRawVector | RCharacterVector {
  return (
    value.type === "logical" ||
    value.type === "integer" ||
    value.type === "double" ||
    value.type === "complex" ||
    value.type === "raw" ||
    value.type === "character"
  );
}

/** Return true for an atomic vector or list. */
export function isVector(value: RValue): value is RVector {
  return isAtomic(value) || value.type === "list";
}

/** Return true for lists carrying R's data.frame class, including package-constructed frames. */
export function isDataFrame(value: RValue): value is RList {
  if (value.type !== "list") return false;
  const classes = value.attributes.get("class");
  const rowNames = value.attributes.get("row.names");
  return (
    classes?.type === "character" &&
    classes.values.includes("data.frame") &&
    (rowNames?.type === "character" || rowNames?.type === "integer")
  );
}

/** Return true for integer vectors carrying the factor class and levels. */
export function isFactor(value: RValue): value is RIntegerVector {
  if (value.type !== "integer") return false;
  const classes = value.attributes.get("class");
  const levels = value.attributes.get("levels");
  return (
    classes?.type === "character" &&
    classes.values.includes("factor") &&
    levels?.type === "character"
  );
}

const missingFactorLevelCache = new WeakMap<RCharacterVector, readonly RFactorLevel[]>();

/** Read exact factor levels, retaining an NA level separately from an empty label. */
export function factorLevels(value: RIntegerVector): readonly RFactorLevel[] {
  const levels = factorLevelVector(value);
  if (levels.missing === undefined) return levels.values;
  let entries = missingFactorLevelCache.get(levels);
  if (entries === undefined) {
    entries = levels.values.map((level, index) => (isMissing(levels, index) ? undefined : level));
    missingFactorLevelCache.set(levels, entries);
  }
  return entries;
}

/** Read the immutable character level vector with its missing-value mask. */
export function factorLevelVector(value: RIntegerVector): RCharacterVector {
  if (!isFactor(value)) {
    throw new RTypeMismatchError("NRT3008", "The value is not a factor.");
  }
  const levels = value.attributes.get("levels");
  if (levels?.type !== "character")
    throw new RTypeMismatchError("NRT3008", "The value is not a factor.");
  return levels;
}

/** Resolve a factor code to a label, validating stored codes without changing code missingness. */
export function factorLabelAt(value: RIntegerVector, index: number): RFactorLevel {
  if (isMissing(value, index)) return undefined;
  const levels = factorLevels(value);
  const code = (value.values[index] ?? 0) - 1;
  if (code < 0 || code >= levels.length)
    throw new RTypeMismatchError("NRT3008", "malformed factor");
  return levels[code];
}

/** Read the validated row count of a NativR data frame. */
export function dataFrameRowCount(value: RList): number {
  if (!isDataFrame(value)) {
    throw new RTypeMismatchError("NRT3007", "The value is not a data frame.");
  }
  const rowNames = value.attributes.get("row.names");
  if (
    rowNames?.type === "integer" &&
    rowNames.length === 2 &&
    isMissing(rowNames, 0) &&
    !isMissing(rowNames, 1)
  ) {
    return Math.abs(rowNames.values[1]!);
  }
  return rowNames?.type === "character" || rowNames?.type === "integer" ? rowNames.length : 0;
}

/** Read one display/matching label without changing the stored row-name representation. */
export function dataFrameRowName(value: RList, index: number): string | undefined {
  const names = value.attributes.get("row.names");
  if (names?.type === "character") return isMissing(names, index) ? undefined : names.values[index];
  if (names?.type !== "integer") return undefined;
  if (names.length === 2 && isMissing(names, 0) && !isMissing(names, 1)) {
    return index >= 0 && index < Math.abs(names.values[1]!) ? String(index + 1) : undefined;
  }
  return index >= 0 && index < names.length && !isMissing(names, index)
    ? String(names.values[index])
    : undefined;
}

/** Materialize labels for APIs that expose character row names, as one allocation. */
export function dataFrameRowNames(value: RList, context: OperatorContext): RCharacterVector {
  const names = value.attributes.get("row.names");
  if (names?.type === "character") return names;
  const count = dataFrameRowCount(value);
  context.allocate(count);
  context.checkpoint();
  return characterVector(
    Array.from(
      { length: count },
      (_, index) => dataFrameRowName(value, index) ?? String(index + 1),
    ),
  );
}

/** The observable compact form retains the sign distinguishing automatic and explicit rows. */
export function rowNamesInfo(value: RValue, type: number, checkpoint: () => void): RValue {
  const rows = objectAttributes(value)?.get("row.names");
  if (rows === undefined) return type === 0 ? R_NULL : integerVector([0]);
  const compact =
    rows.type === "integer" && rows.length === 2 && isMissing(rows, 0) && !isMissing(rows, 1);
  const length = isVector(rows) ? rows.length : 0;
  const automatic = value.type === "list" && value.automaticRowNames === true;
  const signed = compact ? rows.values[1]! : automatic ? -length : length;
  if (type !== 0) return integerVector([type === 2 ? Math.abs(signed) : signed]);
  if (compact) return rows;
  if (automatic && length === 0) return integerVector([]);
  if (automatic || (rows.type === "integer" && length > 2)) {
    for (let i = 0; i < length; i++) {
      checkpoint();
      if (
        rows.type === "character"
          ? isMissing(rows, i) || rows.values[i] !== String(i + 1)
          : rows.type !== "integer" || isMissing(rows, i) || rows.values[i] !== i + 1
      )
        return rows;
    }
    return integerVector([0, signed], [1, 0]);
  }
  return rows;
}

/** Return true when stored row labels are the automatic `1..n` sequence. */
export function hasAutomaticRowSequence(value: RList, context: OperatorContext): boolean {
  const names = value.attributes.get("row.names");
  if (names?.type === "integer") {
    return names.length === 2 && isMissing(names, 0) && !isMissing(names, 1);
  }
  if (names?.type !== "character" || value.automaticRowNames !== true) return false;
  for (let index = 0; index < names.length; index += 1) {
    context.checkpoint();
    if (isMissing(names, index) || names.values[index] !== String(index + 1)) return false;
  }
  return true;
}

/** Expose automatic row labels as the integer sequence without changing stored labels. */
export function dataFrameRowNamesAttribute(
  value: RList,
  context: OperatorContext,
): RValue | undefined {
  const names = value.attributes.get("row.names");
  if (names === undefined || !hasAutomaticRowSequence(value, context)) return names;
  const count = dataFrameRowCount(value);
  context.allocate(count);
  return integerVector(Int32Array.from({ length: count }, (_, index) => index + 1));
}

/** Read stored textual names; callers requiring NA identity inspect the names attribute mask. */
export function vectorNames(value: RAttributedSequence): readonly string[] | undefined {
  const names = value.attributes.get("names");
  if (names === undefined) return undefined;
  if (names.type !== "character" || names.length !== value.length) {
    throw new RTypeMismatchError("NRT3003", "The names attribute is malformed.", {
      details: { valueLength: value.length },
    });
  }
  return names.values.map((name, index) => (isMissing(names, index) ? "" : name));
}

/** Read validated dimensions from a vector when present. */
export function vectorDimensions(value: RAttributedSequence): readonly number[] | undefined {
  const dimensions = value.attributes.get("dim");
  if (dimensions === undefined) return undefined;
  if (dimensions.type !== "integer" || dimensions.missing !== undefined) {
    throw new RTypeMismatchError("NRT3005", "The dim attribute is malformed.");
  }
  const values = [...dimensions.values];
  if (
    values.some((dimension) => dimension < 0) ||
    values.reduce((product, dimension) => product * dimension, 1) !== value.length
  ) {
    throw new RTypeMismatchError("NRT3005", "Dimensions must be non-negative and match length.", {
      details: { valueLength: value.length, dimensions: values },
    });
  }
  return values;
}

/** Read exact class names from a vector when present. */
export function vectorClasses(value: RAttributedSequence): readonly string[] | undefined {
  return objectClasses(value);
}

/** Return an immutable vector clone with an exact names attribute. */
export function withNames<T extends RAttributedSequence>(value: T, names: readonly string[]): T {
  if (names.length !== value.length) {
    throw new RTypeMismatchError("NRT3004", "Names must match vector length.", {
      details: { valueLength: value.length, namesLength: names.length },
    });
  }
  const attributes = new Map(value.attributes);
  attributes.set("names", characterVector(names));
  return { ...value, attributes };
}

/** Return an immutable vector clone with validated dimensions. */
export function withDimensions<T extends RAttributedSequence>(
  value: T,
  dimensions: readonly number[],
): T {
  if (
    dimensions.length === 0 ||
    dimensions.some((dimension) => !Number.isInteger(dimension) || dimension < 0) ||
    dimensions.reduce((product, dimension) => product * dimension, 1) !== value.length
  ) {
    throw new RTypeMismatchError(
      "NRT3006",
      "Dimensions must be non-negative integers matching length.",
      { details: { valueLength: value.length, dimensions } },
    );
  }
  const attributes = new Map(value.attributes);
  attributes.set("dim", integerVector(dimensions));
  return { ...value, attributes };
}

/** Return an immutable vector clone with exact class names. */
export function withClasses<T extends RAttributedSequence>(
  value: T,
  classes: readonly string[],
): T {
  if (classes.length === 0 || classes.some((className) => className === "")) {
    throw new RTypeMismatchError("NRT3010", "Class names must be non-empty.");
  }
  const attributes = new Map(value.attributes);
  attributes.set("class", characterVector(classes));
  return { ...value, attributes };
}

/** Return an immutable vector clone with one validated runtime attribute. */
export function withAttribute<T extends RAttributedSequence>(
  value: T,
  name: string,
  attribute: RValue,
): T {
  if (name.length === 0) {
    throw new RTypeMismatchError("NRT3011", "Attribute names must be non-empty.");
  }
  const attributes = new Map(value.attributes);
  attributes.set(name, attribute);
  return {
    ...value,
    attributes,
    ...(value.type === "list" && name === "row.names"
      ? {
          automaticRowNames:
            attribute.type === "integer" &&
            attribute.length === 2 &&
            isMissing(attribute, 0) &&
            !isMissing(attribute, 1) &&
            attribute.values[1]! <= 0,
        }
      : {}),
  };
}

/** Return an immutable vector clone without one named runtime attribute. */
export function withoutAttribute<T extends RAttributedSequence>(value: T, name: string): T {
  if (!value.attributes.has(name)) return value;
  const attributes = new Map(value.attributes);
  attributes.delete(name);
  return { ...value, attributes };
}

/** Return an immutable vector clone without an explicit class attribute. */
export function withoutClasses<T extends RAttributedSequence>(value: T): T {
  return withoutAttribute(value, "class");
}

/** Create a typed length-one missing vector. */
export function missingValue(
  type: "logical" | "integer" | "double" | "complex" | "character" = "logical",
): RLogicalVector | RIntegerVector | RDoubleVector | RComplexVector | RCharacterVector {
  switch (type) {
    case "logical":
      return logicalVector([0], [1]);
    case "integer":
      return integerVector([0], [1]);
    case "double":
      return doubleVector([0], [1]);
    case "complex":
      return complexVector([0], [0], [1]);
    case "character":
      return characterVector([""], [1]);
  }
}

function withMask<
  T extends
    | Omit<RLogicalVector, "attributes" | "missing">
    | Omit<RIntegerVector, "attributes" | "missing">
    | Omit<RDoubleVector, "attributes" | "missing">
    | Omit<RComplexVector, "attributes" | "missing">
    | Omit<RRawVector, "attributes" | "missing">
    | Omit<RCharacterVector, "attributes" | "missing">,
>(
  vector: T,
  missing: ArrayLike<number> | undefined,
): T & { readonly attributes: RAttributes; readonly missing?: Uint8Array } {
  if (missing === undefined) {
    return { ...vector, attributes: EMPTY_ATTRIBUTES };
  }
  const mask = Uint8Array.from(missing, (value) => (value === 0 ? 0 : 1));
  if (mask.length !== vector.length) {
    throw new RTypeMismatchError("NRT3001", "A missing mask must match vector length.", {
      details: { vectorLength: vector.length, maskLength: mask.length },
    });
  }
  return { ...vector, missing: mask, attributes: EMPTY_ATTRIBUTES };
}
import type { SourceSpan } from "@nativr/ast";
