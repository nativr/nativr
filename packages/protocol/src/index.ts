/** Current Worker wire protocol version. */
export const PROTOCOL_VERSION = 1 as const;

/** Optional exact vector names transported alongside one-dimensional values. */
export interface RSnapshotNames {
  readonly names?: readonly string[];
  readonly dim?: readonly number[];
}

/** Atomic or list value schema transported through structured clone. */
export type RValueSnapshot =
  | { readonly version: 1; readonly type: "null" }
  | (RSnapshotNames & {
      readonly version: 1;
      readonly type: "logical";
      readonly values: Uint8Array;
      readonly missing?: Uint8Array;
    })
  | (RSnapshotNames & {
      readonly version: 1;
      readonly type: "integer";
      readonly values: Int32Array;
      readonly missing?: Uint8Array;
    })
  | (RSnapshotNames & {
      readonly version: 1;
      readonly type: "double";
      readonly values: Float64Array;
      readonly missing?: Uint8Array;
    })
  | (RSnapshotNames & {
      readonly version: 1;
      readonly type: "complex";
      readonly real: Float64Array;
      readonly imaginary: Float64Array;
      readonly missing?: Uint8Array;
    })
  | (RSnapshotNames & {
      readonly version: 1;
      readonly type: "raw";
      readonly values: Uint8Array;
    })
  | (RSnapshotNames & {
      readonly version: 1;
      readonly type: "character";
      readonly values: readonly string[];
      readonly missing?: Uint8Array;
    })
  | (RSnapshotNames & {
      readonly version: 1;
      readonly type: "list";
      readonly values: readonly RValueSnapshot[];
    })
  | (RSnapshotNames & {
      readonly version: 1;
      readonly type: "pairlist";
      readonly values: readonly RValueSnapshot[];
    })
  | {
      readonly version: 1;
      readonly type: "formula";
      readonly response?: string;
      readonly terms: readonly string[];
      readonly variables: readonly string[];
      readonly intercept: boolean;
    }
  | { readonly version: 1; readonly type: "symbol"; readonly name: string }
  | { readonly version: 1; readonly type: "language"; readonly source: string }
  | { readonly version: 1; readonly type: "expression"; readonly sources: readonly string[] };

/** Runtime limits repeated here to keep the wire package standalone. */
export interface ProtocolRuntimeLimits {
  readonly maxSteps: number;
  readonly maxCallDepth: number;
  readonly maxVectorLength: number;
  readonly maxAllocatedElements: number;
  readonly maxOutputBytes: number;
  readonly maxPackageResourceBytes: number;
}

/** One immutable file installed with a browser-supplied pure-R package. */
export interface PureRPackageResource {
  /** Installed package-relative path, after the source package's `inst/` prefix is removed. */
  readonly path: string;
  /** Binary contents encoded as canonical base64 so artifacts remain JSON serializable. */
  readonly data: string;
}

/** One browser-supplied, source-only R package archive. */
export interface PureRPackageBundle {
  /** Original package DESCRIPTION in DCF syntax. */
  readonly description: string;
  /** Audited NAMESPACE declarations after deterministic source-platform selection. */
  readonly namespace: string;
  /** Audited R source files in deterministic package-relative order. */
  readonly rSources: readonly {
    readonly path: string;
    readonly source: string;
  }[];
  /** Optional immutable package files used through browser-safe virtual package paths. */
  readonly resources?: readonly PureRPackageResource[];
}

/** One routine in an explicitly registered browser-safe native/Wasm module. */
export interface PublicNativeRoutineDefinition {
  readonly name: string;
  /** Null denotes a variadic routine. */
  readonly numParameters: number | null;
}

/** Data-only module metadata used to resolve .Call without loading ambient dynamic libraries. */
export interface PublicNativeModuleDefinition {
  readonly name: string;
  readonly path: string;
  readonly dynamicLookup: boolean;
  readonly forceSymbols: boolean;
  readonly routines: readonly PublicNativeRoutineDefinition[];
}

/** One resolved .Call request sent to the embedding application's native/Wasm adapter. */
export interface PublicNativeCallRequest {
  readonly module: string;
  readonly routine: string;
  readonly arguments: readonly RValueSnapshot[];
}

/** One data-only value returned by a native/Wasm adapter. */
export interface PublicNativeCallResult {
  readonly value: RValueSnapshot;
}

/** A structured warning crossing the Worker boundary. */
export interface PublicRWarning {
  readonly code: string;
  readonly message: string;
  readonly span?: PublicSourceSpan;
  readonly call?: string;
  /** GNU R condition classes in dispatch order. */
  readonly classes?: readonly string[];
}

/** Text emitted by an evaluation across inline and Worker hosts. */
export interface PublicOutputEvent {
  readonly stream: "stdout" | "stderr" | "message";
  readonly text: string;
}

/** One explicit stream redirection requested by system2(). */
export type PublicSystemCommandRedirection =
  | { readonly mode: "console" | "capture" | "discard" }
  | { readonly mode: "file"; readonly path: string };

interface PublicSystemCommandRequestBase {
  readonly command: string;
  readonly intern: boolean;
  readonly ignoreStdout: boolean;
  readonly ignoreStderr: boolean;
  readonly wait: boolean;
  readonly input: readonly string[] | null;
  /** Exact pipe stdin text; system(input=) continues to use line-oriented `input`. */
  readonly inputText: string | null;
  readonly showOutputOnConsole: boolean;
  readonly minimized: boolean;
  readonly invisible: boolean;
  readonly timeoutSeconds: number;
  readonly receiveConsoleSignals: boolean;
}

/** A system(), system2(), or pipe() command that R code asks an embedding host to execute explicitly. */
export type PublicSystemCommandRequest =
  | (PublicSystemCommandRequestBase & { readonly operation: "system" | "pipe" })
  | (PublicSystemCommandRequestBase & {
      readonly operation: "system2";
      readonly commandElements: readonly string[];
      readonly args: readonly string[];
      readonly environment: readonly string[];
      readonly stdinPath: string | null;
      readonly stdout: PublicSystemCommandRedirection;
      readonly stderr: PublicSystemCommandRedirection;
    });

/** Text and status returned by an explicitly configured command host. */
export interface PublicSystemCommandResult {
  readonly status: number;
  readonly stdout?: string;
  readonly stderr?: string;
  readonly errorMessage?: string;
  readonly failedToStart?: boolean;
  readonly timedOut?: boolean;
}

/** One terminal-style line request emitted to an explicitly configured host. */
export interface PublicReadlineRequest {
  /** Already truncated GNU R-style prompt text; an empty string means no prompt. */
  readonly prompt: string;
}

/** One URL connection read delegated to an explicitly configured host transport. */
export interface PublicUrlRequest {
  readonly url: string;
  readonly method: "default" | "internal" | "libcurl" | "wininet";
  readonly headers: readonly { readonly name: string; readonly value: string }[];
}

/** Bounded response bytes supplied by the URL connection host. */
export interface PublicUrlResult {
  readonly body: Uint8Array;
}

/** One socket operation delegated to an explicit host transport. */
export type PublicSocketRequest =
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
    }
  | { readonly operation: "close-all"; readonly sessionId: number };

/** Bounded result returned by the socket host. Read operations require both fields. */
export interface PublicSocketResult {
  readonly body?: Uint8Array;
  readonly incomplete?: boolean;
}

/** Character-formatted table emitted for a browser or other host data viewer. */
export interface PublicDataViewEvent {
  readonly title: string;
  readonly columns: readonly {
    readonly name: string;
    readonly values: readonly string[];
  }[];
  readonly rowNames?: readonly string[];
}

/** A navigation request that the embedding host may display, open, or reject. */
export type PublicBrowseEvent =
  | {
      readonly kind: "url";
      readonly url: string;
    }
  | {
      readonly kind: "file";
      readonly url: string;
      readonly mimeType: string;
      readonly bytes: Uint8Array;
    };

/** Device-independent drawing command returned to a browser graphics host. */
export type PublicGraphicsEvent =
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
      readonly segments: readonly {
        readonly x0: number;
        readonly y0: number;
        readonly x1: number;
        readonly y1: number;
        /** CSS-compatible #RRGGBBAA color. */
        readonly color: string;
        /** `solid` or an even-length hexadecimal dash sequence. */
        readonly lineType: string;
        readonly lineWidth: number;
        /** Resolved R `lend` style for the open segment endpoints. */
        readonly lineCap?: "round" | "butt" | "square";
      }[];
    }
  | {
      readonly kind: "points";
      readonly points: readonly {
        readonly x: number;
        readonly y: number;
        /** An R plotting-symbol code or one literal Unicode character. */
        readonly symbol: number | string;
        /** CSS-compatible #RRGGBBAA border/text color. */
        readonly color: string;
        /** CSS-compatible #RRGGBBAA fill color for symbols 21 through 25. */
        readonly fill: string;
        /** Device-independent `cex` multiplier. */
        readonly size: number;
        readonly lineWidth: number;
      }[];
    }
  | {
      readonly kind: "text";
      readonly labels: readonly {
        readonly x: number;
        readonly y: number;
        readonly label: string;
        /** CSS-compatible #RRGGBBAA color. */
        readonly color: string;
        /** Device-independent `cex` multiplier. */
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
      }[];
    }
  | {
      readonly kind: "polygon";
      readonly polygons: readonly {
        readonly x: readonly number[];
        readonly y: readonly number[];
        /** CSS-compatible #RRGGBBAA solid fill color. */
        readonly fill: string;
        /** CSS-compatible #RRGGBBAA border color. */
        readonly border: string;
        /** `blank`, `solid`, or an even-length hexadecimal dash sequence. */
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
      }[];
    }
  | {
      readonly kind: "box";
      readonly edges: readonly ("top" | "right" | "bottom" | "left")[];
      /** CSS-compatible #RRGGBBAA color. */
      readonly color: string;
      /** `solid` or an even-length hexadecimal dash sequence. */
      readonly lineType: string;
      readonly lineWidth: number;
    }
  | {
      readonly kind: "boxplot";
      readonly horizontal: boolean;
      readonly notch: boolean;
      readonly groups: readonly {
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
      }[];
    }
  | {
      readonly kind: "legend";
      readonly position:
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
      readonly entries: readonly {
        readonly label: string;
        readonly textColor: string;
        readonly color: string;
        readonly fill?: string;
        readonly border?: string;
        readonly lineType?: string;
        readonly lineWidth?: number;
        readonly pointSymbol?: string;
      }[];
      readonly box: boolean;
      readonly background: string;
      readonly columns: number;
      readonly cex: number;
      readonly title?: string;
    };

/** Source positions are wire-only plain records. */
export interface PublicSourcePosition {
  readonly offset: number;
  readonly line: number;
  readonly column: number;
}

/** A half-open source range. */
export interface PublicSourceSpan {
  readonly start: PublicSourcePosition;
  readonly end: PublicSourcePosition;
}

/** Serializable NativR error contract. */
export interface SerializedNativRError {
  readonly name: string;
  readonly code: string;
  readonly message: string;
  readonly span?: PublicSourceSpan;
  readonly details?: Readonly<Record<string, unknown>>;
  readonly stack?: string;
}

/** Capability status for one syntax family. */
export type SyntaxCapability = "supported" | "parsed" | "unsupported";

/** Machine-readable compatibility manifest. */
export interface CapabilityManifest {
  readonly nativrVersion: string;
  readonly protocolVersion: 1;
  readonly targetRVersion: string;
  readonly semanticProfileVersion: string;
  /** @deprecated Use semanticProfileVersion. Retained for protocol-v1 consumers. */
  readonly languageSubsetVersion: string;
  readonly syntax: Readonly<Record<string, SyntaxCapability>>;
  readonly packages: readonly {
    readonly name: string;
    readonly referenceVersion?: string;
    readonly functions: readonly {
      readonly name: string;
      readonly compatibility: "api" | "shape" | "numeric" | "behavioral";
    }[];
    readonly bindings?: readonly {
      readonly name: string;
      readonly compatibility: "api" | "shape" | "numeric" | "behavioral";
    }[];
  }[];
  readonly backends: readonly string[];
}

/** Shared envelope for every request and response. */
export interface ProtocolEnvelope {
  readonly protocolVersion: 1;
  readonly id: string;
}

/** Worker initialization request. */
export interface InitRequest extends ProtocolEnvelope {
  readonly kind: "init";
  /** Browser-owned positive session identity; never a host operating-system process ID. */
  readonly sessionProcessId?: number;
  readonly assets: {
    readonly treeSitterRuntimeWasm: string;
    readonly rGrammarWasm: string;
    /** Correctly rounded elementary-function module (RFC-0007); omitted sessions load none. */
    readonly elementaryWasm?: string;
  };
  readonly limits?: Partial<ProtocolRuntimeLimits>;
  readonly packages?: readonly PureRPackageBundle[];
  readonly environmentVariables?: Readonly<Record<string, string>>;
  /** Explicit executable names and resolved paths available to base::Sys.which(). */
  readonly executablePaths?: Readonly<Record<string, string>>;
  readonly nativeModules?: readonly PublicNativeModuleDefinition[];
  /** Whether the embedding facade configured an interactive line-prompt handler. */
  readonly readline?: boolean;
  /** Whether the embedding facade configured an explicit URL transport. */
  readonly url?: boolean;
  /** Whether the embedding facade configured an explicit socket transport. */
  readonly socket?: boolean;
  readonly debug: boolean;
}

/** Evaluate source code. */
export interface EvalRequest extends ProtocolEnvelope {
  readonly kind: "eval";
  readonly code: string;
  /** Opt-in continuation when a top-level error has a callable options(error=) handler. */
  readonly topLevelErrorHandling?: "option";
  /** Print visible top-level expressions through R's print() dispatch. */
  readonly printVisibleTopLevel?: boolean;
}

/** Assign one lossless runtime snapshot. */
export interface AssignRequest extends ProtocolEnvelope {
  readonly kind: "assign";
  readonly name: string;
  readonly value: RValueSnapshot;
}

/** Get one global binding. */
export interface GetRequest extends ProtocolEnvelope {
  readonly kind: "get";
  readonly name: string;
}

/** Call one named function with positional values. */
export interface CallRequest extends ProtocolEnvelope {
  readonly kind: "call";
  readonly name: string;
  readonly arguments: readonly RValueSnapshot[];
}

/** Query capabilities. */
export interface CapabilitiesRequest extends ProtocolEnvelope {
  readonly kind: "capabilities";
}

/** Reset mutable session state. */
export interface ResetRequest extends ProtocolEnvelope {
  readonly kind: "reset";
}

/** Dispose the runtime. */
export interface DisposeRequest extends ProtocolEnvelope {
  readonly kind: "dispose";
}

/** Resolve a command request emitted while a Worker evaluation is suspended. */
export type SystemCommandResultRequest = ProtocolEnvelope &
  (
    | { readonly kind: "system-command-result"; readonly result: PublicSystemCommandResult }
    | {
        readonly kind: "system-command-result";
        readonly error: { readonly code: string; readonly message: string };
      }
  );

/** Resolve a .Call request emitted while Worker evaluation is suspended. */
export type NativeCallResultRequest = ProtocolEnvelope &
  (
    | { readonly kind: "native-call-result"; readonly result: PublicNativeCallResult }
    | {
        readonly kind: "native-call-result";
        readonly error: { readonly code: string; readonly message: string };
      }
  );

/** Resolve a terminal-line request emitted while Worker evaluation is suspended. */
export type ReadlineResultRequest = ProtocolEnvelope &
  (
    | { readonly kind: "readline-result"; readonly value: string }
    | {
        readonly kind: "readline-result";
        readonly error: { readonly code: string; readonly message: string };
      }
  );

/** Resolve a URL request emitted while Worker evaluation is suspended. */
export type UrlResultRequest = ProtocolEnvelope &
  (
    | { readonly kind: "url-result"; readonly result: PublicUrlResult }
    | {
        readonly kind: "url-result";
        readonly error: { readonly code: string; readonly message: string };
      }
  );

/** Resolve a socket request emitted while Worker evaluation is suspended. */
export type SocketResultRequest = ProtocolEnvelope &
  (
    | { readonly kind: "socket-result"; readonly result: PublicSocketResult }
    | {
        readonly kind: "socket-result";
        readonly error: { readonly code: string; readonly message: string };
      }
  );

/** All valid Worker requests. */
export type WorkerRequest =
  | InitRequest
  | EvalRequest
  | AssignRequest
  | GetRequest
  | CallRequest
  | CapabilitiesRequest
  | ResetRequest
  | DisposeRequest
  | SystemCommandResultRequest
  | NativeCallResultRequest
  | ReadlineResultRequest
  | UrlResultRequest
  | SocketResultRequest;

/** Evaluation data returned internally to the public facade. */
export interface PublicTopLevelError {
  /** One-based index of the top-level expression in the source program. */
  readonly expressionIndex: number;
  readonly code: string;
  readonly message: string;
}

export interface WireEvaluationResult {
  readonly raw: RValueSnapshot;
  readonly visible: boolean;
  /** Older protocol-v1 Workers omit this field; clients normalize it to an empty list. */
  readonly topLevelErrors?: readonly PublicTopLevelError[];
  readonly warnings: readonly PublicRWarning[];
  readonly output?: readonly PublicOutputEvent[];
  readonly dataViews?: readonly PublicDataViewEvent[];
  readonly browseRequests?: readonly PublicBrowseEvent[];
  readonly graphics?: readonly PublicGraphicsEvent[];
  readonly elapsedMs: number;
  readonly runtimeReset: boolean;
}

/** Success payloads keyed by their originating operation. */
export type WorkerSuccessPayload =
  | { readonly kind: "ready" }
  | { readonly kind: "evaluation"; readonly result: WireEvaluationResult }
  | { readonly kind: "value"; readonly value: RValueSnapshot }
  | { readonly kind: "capabilities"; readonly value: CapabilityManifest }
  | { readonly kind: "void" };

/** A correlated successful response. */
export interface SuccessResponse extends ProtocolEnvelope {
  readonly kind: "success";
  readonly payload: WorkerSuccessPayload;
}

/** A correlated failed response. */
export interface ErrorResponse extends ProtocolEnvelope {
  readonly kind: "error";
  readonly error: SerializedNativRError;
}

/** A warning event emitted before the final response. */
export interface WarningEvent extends ProtocolEnvelope {
  readonly kind: "warning";
  readonly warning: PublicRWarning;
}

/** Future-ready textual output event. */
export interface OutputEvent extends ProtocolEnvelope, PublicOutputEvent {
  readonly kind: "output";
}

/** A correlated command request that must be approved and handled by the embedding host. */
export interface SystemCommandEvent extends ProtocolEnvelope {
  readonly kind: "system-command";
  readonly request: PublicSystemCommandRequest;
}

/** A correlated .Call request handled by an explicitly configured typed adapter. */
export interface NativeCallEvent extends ProtocolEnvelope {
  readonly kind: "native-call";
  readonly request: PublicNativeCallRequest;
}

/** A correlated terminal-line request handled by the embedding facade. */
export interface ReadlineEvent extends ProtocolEnvelope {
  readonly kind: "readline";
  readonly request: PublicReadlineRequest;
}

/** A correlated URL read request handled by the embedding facade. */
export interface UrlEvent extends ProtocolEnvelope {
  readonly kind: "url";
  readonly request: PublicUrlRequest;
}

/** A correlated socket operation handled by the embedding facade. */
export interface SocketEvent extends ProtocolEnvelope {
  readonly kind: "socket";
  readonly request: PublicSocketRequest;
}

/** All valid Worker responses and events. */
export type WorkerResponse =
  | SuccessResponse
  | ErrorResponse
  | WarningEvent
  | OutputEvent
  | SystemCommandEvent
  | NativeCallEvent
  | ReadlineEvent
  | UrlEvent
  | SocketEvent;

/** Guard a finite protocol request before dispatch. */
export function isWorkerRequest(value: unknown): value is WorkerRequest {
  if (!isEnvelope(value) || typeof value.kind !== "string") return false;
  switch (value.kind) {
    case "init":
      return (
        // Removed host-resource injection: reject any residual systemPackageResources field.
        !Object.prototype.hasOwnProperty.call(value, "systemPackageResources") &&
        (value.sessionProcessId === undefined ||
          (typeof value.sessionProcessId === "number" &&
            Number.isInteger(value.sessionProcessId) &&
            value.sessionProcessId > 0 &&
            value.sessionProcessId <= 2_147_483_647)) &&
        isRecord(value.assets) &&
        typeof value.assets.treeSitterRuntimeWasm === "string" &&
        typeof value.assets.rGrammarWasm === "string" &&
        (value.assets.elementaryWasm === undefined ||
          typeof value.assets.elementaryWasm === "string") &&
        (value.packages === undefined ||
          (Array.isArray(value.packages) && value.packages.every(isPureRPackageBundle))) &&
        (value.environmentVariables === undefined ||
          isEnvironmentVariableRecord(value.environmentVariables)) &&
        (value.executablePaths === undefined || isExecutablePathRecord(value.executablePaths)) &&
        (value.nativeModules === undefined ||
          (Array.isArray(value.nativeModules) && value.nativeModules.every(isNativeModule))) &&
        (value.readline === undefined || typeof value.readline === "boolean") &&
        (value.url === undefined || typeof value.url === "boolean") &&
        (value.socket === undefined || typeof value.socket === "boolean") &&
        typeof value.debug === "boolean"
      );
    case "eval":
      return (
        typeof value.code === "string" &&
        (value.topLevelErrorHandling === undefined || value.topLevelErrorHandling === "option") &&
        (value.printVisibleTopLevel === undefined ||
          typeof value.printVisibleTopLevel === "boolean")
      );
    case "assign":
      return typeof value.name === "string" && isRValueSnapshot(value.value);
    case "get":
      return typeof value.name === "string";
    case "call":
      return (
        typeof value.name === "string" &&
        Array.isArray(value.arguments) &&
        value.arguments.every(isRValueSnapshot)
      );
    case "capabilities":
    case "reset":
    case "dispose":
      return true;
    case "system-command-result":
      return (
        (isSystemCommandResult(value.result) && value.error === undefined) ||
        (isRecord(value.error) &&
          typeof value.error.code === "string" &&
          typeof value.error.message === "string" &&
          value.result === undefined)
      );
    case "native-call-result":
      return (
        (isNativeCallResult(value.result) && value.error === undefined) ||
        (isRecord(value.error) &&
          typeof value.error.code === "string" &&
          typeof value.error.message === "string" &&
          value.result === undefined)
      );
    case "readline-result":
      return (
        (typeof value.value === "string" &&
          !/[\0\r\n]/u.test(value.value) &&
          value.error === undefined) ||
        (isRecord(value.error) &&
          typeof value.error.code === "string" &&
          typeof value.error.message === "string" &&
          value.value === undefined)
      );
    case "url-result":
      return (
        (isUrlResult(value.result) && value.error === undefined) ||
        (isRecord(value.error) &&
          typeof value.error.code === "string" &&
          typeof value.error.message === "string" &&
          value.result === undefined)
      );
    case "socket-result":
      return (
        (isSocketResult(value.result) && value.error === undefined) ||
        (isRecord(value.error) &&
          typeof value.error.code === "string" &&
          typeof value.error.message === "string" &&
          value.result === undefined)
      );
    default:
      return false;
  }
}

/** Guard a finite protocol response before resolving client promises. */
export function isWorkerResponse(value: unknown): value is WorkerResponse {
  if (!isEnvelope(value) || typeof value.kind !== "string") return false;
  switch (value.kind) {
    case "success":
      return isRecord(value.payload) && typeof value.payload.kind === "string";
    case "error":
      return (
        isRecord(value.error) &&
        typeof value.error.name === "string" &&
        typeof value.error.code === "string" &&
        typeof value.error.message === "string"
      );
    case "warning":
      return (
        isRecord(value.warning) &&
        typeof value.warning.code === "string" &&
        typeof value.warning.message === "string"
      );
    case "output":
      return typeof value.text === "string" && typeof value.stream === "string";
    case "system-command":
      return isSystemCommandRequest(value.request);
    case "native-call":
      return isNativeCallRequest(value.request);
    case "readline":
      return isReadlineRequest(value.request);
    case "url":
      return isUrlRequest(value.request);
    case "socket":
      return isSocketRequest(value.request);
    default:
      return false;
  }
}

/** Guard a lossless snapshot before reconstructing runtime values. */
export function isRValueSnapshot(value: unknown): value is RValueSnapshot {
  if (!isRecord(value) || value.version !== 1 || typeof value.type !== "string") return false;
  switch (value.type) {
    case "null":
      return true;
    case "logical":
      return (
        value.values instanceof Uint8Array &&
        validMask(value.missing, value.values.length) &&
        validNames(value.names, value.values.length) &&
        validDimensions(value.dim, value.values.length)
      );
    case "integer":
      return (
        value.values instanceof Int32Array &&
        validMask(value.missing, value.values.length) &&
        validNames(value.names, value.values.length) &&
        validDimensions(value.dim, value.values.length)
      );
    case "double":
      return (
        value.values instanceof Float64Array &&
        validMask(value.missing, value.values.length) &&
        validNames(value.names, value.values.length) &&
        validDimensions(value.dim, value.values.length)
      );
    case "complex":
      return (
        value.real instanceof Float64Array &&
        value.imaginary instanceof Float64Array &&
        value.real.length === value.imaginary.length &&
        validMask(value.missing, value.real.length) &&
        validNames(value.names, value.real.length) &&
        validDimensions(value.dim, value.real.length)
      );
    case "raw":
      return (
        value.values instanceof Uint8Array &&
        validNames(value.names, value.values.length) &&
        validDimensions(value.dim, value.values.length)
      );
    case "character":
      return (
        Array.isArray(value.values) &&
        value.values.every((item) => typeof item === "string") &&
        validMask(value.missing, value.values.length) &&
        validNames(value.names, value.values.length) &&
        validDimensions(value.dim, value.values.length)
      );
    case "list":
      return (
        Array.isArray(value.values) &&
        value.values.every(isRValueSnapshot) &&
        validNames(value.names, value.values.length) &&
        validDimensions(value.dim, value.values.length)
      );
    case "pairlist":
      return (
        Array.isArray(value.values) &&
        value.values.every(isRValueSnapshot) &&
        validNames(value.names, value.values.length) &&
        validDimensions(value.dim, value.values.length)
      );
    case "formula":
      return (
        (value.response === undefined || validFormulaName(value.response)) &&
        Array.isArray(value.terms) &&
        value.terms.every(validFormulaName) &&
        new Set(value.terms).size === value.terms.length &&
        Array.isArray(value.variables) &&
        value.variables.every(validFormulaName) &&
        new Set(value.variables).size === value.variables.length &&
        typeof value.intercept === "boolean"
      );
    case "symbol":
      return typeof value.name === "string" && value.name.length > 0;
    case "language":
      return typeof value.source === "string" && value.source.length > 0;
    case "expression":
      return (
        Array.isArray(value.sources) && value.sources.every((item) => typeof item === "string")
      );
    default:
      return false;
  }
}

function isEnvelope(value: unknown): value is Record<string, unknown> & ProtocolEnvelope {
  return (
    isRecord(value) &&
    value.protocolVersion === PROTOCOL_VERSION &&
    typeof value.id === "string" &&
    value.id.length > 0
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isEnvironmentVariableRecord(value: unknown): value is Readonly<Record<string, string>> {
  return (
    isRecord(value) &&
    !Array.isArray(value) &&
    Object.entries(value).every(
      ([name, entry]) =>
        name.length > 0 &&
        !name.includes("\0") &&
        typeof entry === "string" &&
        !entry.includes("\0"),
    )
  );
}

function isExecutablePathRecord(value: unknown): value is Readonly<Record<string, string>> {
  return (
    isRecord(value) &&
    !Array.isArray(value) &&
    Object.entries(value).every(
      ([name, entry]) =>
        name.length > 0 &&
        !name.includes("\0") &&
        typeof entry === "string" &&
        entry.length > 0 &&
        !entry.includes("\0"),
    )
  );
}

function isNativeModule(value: unknown): value is PublicNativeModuleDefinition {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    value.name.length > 0 &&
    !value.name.includes("\0") &&
    typeof value.path === "string" &&
    value.path.length > 0 &&
    !value.path.includes("\0") &&
    typeof value.dynamicLookup === "boolean" &&
    typeof value.forceSymbols === "boolean" &&
    Array.isArray(value.routines) &&
    value.routines.every(
      (routine) =>
        isRecord(routine) &&
        typeof routine.name === "string" &&
        routine.name.length > 0 &&
        !routine.name.includes("\0") &&
        (routine.numParameters === null ||
          (typeof routine.numParameters === "number" &&
            Number.isInteger(routine.numParameters) &&
            routine.numParameters >= 0)),
    )
  );
}

function isNativeCallRequest(value: unknown): value is PublicNativeCallRequest {
  return (
    isRecord(value) &&
    typeof value.module === "string" &&
    value.module.length > 0 &&
    typeof value.routine === "string" &&
    value.routine.length > 0 &&
    Array.isArray(value.arguments) &&
    value.arguments.every(isRValueSnapshot)
  );
}

function isNativeCallResult(value: unknown): value is PublicNativeCallResult {
  return isRecord(value) && isRValueSnapshot(value.value);
}

function isSystemCommandRequest(value: unknown): value is PublicSystemCommandRequest {
  if (!(
    isRecord(value) &&
    (value.operation === "system" || value.operation === "system2" || value.operation === "pipe") &&
    typeof value.command === "string" &&
    !value.command.includes("\0") &&
    typeof value.intern === "boolean" &&
    typeof value.ignoreStdout === "boolean" &&
    typeof value.ignoreStderr === "boolean" &&
    typeof value.wait === "boolean" &&
    (value.input === null ||
      (Array.isArray(value.input) &&
        value.input.every((line) => typeof line === "string" && !line.includes("\0")))) &&
    (value.inputText === null ||
      (typeof value.inputText === "string" && !value.inputText.includes("\0"))) &&
    typeof value.showOutputOnConsole === "boolean" &&
    typeof value.minimized === "boolean" &&
    typeof value.invisible === "boolean" &&
    typeof value.timeoutSeconds === "number" &&
    Number.isFinite(value.timeoutSeconds) &&
    value.timeoutSeconds >= 0 &&
    typeof value.receiveConsoleSignals === "boolean"
  )) {
    return false;
  }
  if (value.operation !== "system2") return true;
  return (
    isNulFreeStringArray(value.commandElements) &&
    isNulFreeStringArray(value.args) &&
    isNulFreeStringArray(value.environment) &&
    (value.stdinPath === null ||
      (typeof value.stdinPath === "string" && !value.stdinPath.includes("\0"))) &&
    isSystemCommandRedirection(value.stdout) &&
    isSystemCommandRedirection(value.stderr)
  );
}

function isNulFreeStringArray(value: unknown): value is readonly string[] {
  return (
    Array.isArray(value) &&
    value.every((entry) => typeof entry === "string" && !entry.includes("\0"))
  );
}

function isSystemCommandRedirection(value: unknown): value is PublicSystemCommandRedirection {
  if (!isRecord(value)) return false;
  if (value.mode === "console" || value.mode === "capture" || value.mode === "discard") {
    return true;
  }
  return value.mode === "file" && typeof value.path === "string" && !value.path.includes("\0");
}

function isReadlineRequest(value: unknown): value is PublicReadlineRequest {
  return isRecord(value) && typeof value.prompt === "string" && !value.prompt.includes("\0");
}

function isUrlRequest(value: unknown): value is PublicUrlRequest {
  return (
    isRecord(value) &&
    typeof value.url === "string" &&
    !/[\0\r\n]/u.test(value.url) &&
    typeof value.method === "string" &&
    ["default", "internal", "libcurl", "wininet"].includes(value.method) &&
    Array.isArray(value.headers) &&
    value.headers.every(
      (header) =>
        isRecord(header) &&
        typeof header.name === "string" &&
        header.name.length > 0 &&
        !/[\0\r\n]/u.test(header.name) &&
        typeof header.value === "string" &&
        !/[\0\r\n]/u.test(header.value),
    )
  );
}

function isUrlResult(value: unknown): value is PublicUrlResult {
  return isRecord(value) && value.body instanceof Uint8Array;
}

function isSocketRequest(value: unknown): value is PublicSocketRequest {
  if (
    !isRecord(value) ||
    !Number.isSafeInteger(value.sessionId) ||
    (value.sessionId as number) <= 0
  ) {
    return false;
  }
  if (value.operation === "close-all") return true;
  if (!Number.isSafeInteger(value.connectionId) || (value.connectionId as number) < 3) return false;
  switch (value.operation) {
    case "open":
      return (
        typeof value.host === "string" &&
        !/[\0\r\n]/u.test(value.host) &&
        Number.isSafeInteger(value.port) &&
        (value.port as number) >= 1 &&
        (value.port as number) <= 65_535 &&
        typeof value.server === "boolean" &&
        typeof value.blocking === "boolean" &&
        typeof value.open === "string" &&
        typeof value.encoding === "string" &&
        typeof value.timeoutSeconds === "number" &&
        Number.isFinite(value.timeoutSeconds) &&
        value.timeoutSeconds >= 0 &&
        Array.isArray(value.options) &&
        value.options.every((option) => typeof option === "string" && !option.includes("\0"))
      );
    case "read":
      return Number.isSafeInteger(value.maxBytes) && (value.maxBytes as number) >= 0;
    case "write":
      return value.bytes instanceof Uint8Array;
    case "timeout":
      return (
        typeof value.timeoutSeconds === "number" &&
        Number.isFinite(value.timeoutSeconds) &&
        value.timeoutSeconds >= 0
      );
    case "close":
      return true;
    default:
      return false;
  }
}

function isSocketResult(value: unknown): value is PublicSocketResult {
  return (
    isRecord(value) &&
    (value.body === undefined || value.body instanceof Uint8Array) &&
    (value.incomplete === undefined || typeof value.incomplete === "boolean")
  );
}

function isSystemCommandResult(value: unknown): value is PublicSystemCommandResult {
  return (
    isRecord(value) &&
    typeof value.status === "number" &&
    Number.isSafeInteger(value.status) &&
    value.status >= 0 &&
    value.status <= 2_147_483_647 &&
    (value.stdout === undefined || typeof value.stdout === "string") &&
    (value.stderr === undefined || typeof value.stderr === "string") &&
    (value.errorMessage === undefined || typeof value.errorMessage === "string") &&
    (value.failedToStart === undefined || typeof value.failedToStart === "boolean") &&
    (value.timedOut === undefined || typeof value.timedOut === "boolean")
  );
}

function isPureRPackageBundle(value: unknown): value is PureRPackageBundle {
  return (
    isRecord(value) &&
    typeof value.description === "string" &&
    typeof value.namespace === "string" &&
    Array.isArray(value.rSources) &&
    value.rSources.every(
      (entry) =>
        isRecord(entry) && typeof entry.path === "string" && typeof entry.source === "string",
    ) &&
    (value.resources === undefined ||
      (Array.isArray(value.resources) &&
        value.resources.every(
          (entry) =>
            isRecord(entry) && typeof entry.path === "string" && typeof entry.data === "string",
        )))
  );
}

function validMask(value: unknown, length: number): boolean {
  return value === undefined || (value instanceof Uint8Array && value.length === length);
}

function validNames(value: unknown, length: number): boolean {
  return (
    value === undefined ||
    (Array.isArray(value) &&
      value.length === length &&
      value.every((item) => typeof item === "string"))
  );
}

function validDimensions(value: unknown, length: number): boolean {
  return (
    value === undefined ||
    (Array.isArray(value) &&
      value.length > 0 &&
      value.every((dimension) => Number.isSafeInteger(dimension) && (dimension as number) >= 0) &&
      value.reduce((product, dimension) => product * (dimension as number), 1) === length)
  );
}

function validFormulaName(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}
