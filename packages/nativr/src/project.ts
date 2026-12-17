import type { PureRPackageBundle } from "@nativr/protocol";
import {
  DEFAULT_RUNTIME_LIMITS,
  isCanonicalBase64,
  NativRError,
  runtimePackageDependencySatisfied,
} from "@nativr/runtime";
import { createR } from "./api.js";
import type { CreateROptions, PublicEvaluationResult } from "./api.js";
import { parseDependencies, parseDescription } from "./pure-r-package.js";

export const MAX_PROJECT_BYTES = 16 * 1024 * 1024;

export interface OpenProjectOptions extends Pick<
  CreateROptions,
  "execution" | "assets" | "timeoutMs"
> {
  /** Optional trusted sha256-HEX value obtained independently from the file. */
  readonly expectedIntegrity?: string;
}

export interface NativRProject {
  readonly entry: string;
  readonly source: string;
  readonly files: readonly string[];
  readonly packages: readonly string[];
  readonly integrity: string;
  /** Run the original entry with fresh bindings and files on each run. */
  run(): Promise<PublicEvaluationResult>;
  reset(): Promise<void>;
  interrupt(): Promise<void>;
  dispose(): Promise<void>;
}

function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new NativRError("NRS5016", message);
}

function record(input: unknown): Record<string, unknown> {
  check(input && typeof input === "object" && !Array.isArray(input), "Invalid project record.");
  return input as Record<string, unknown>;
}

async function digest(payload: unknown): Promise<string> {
  check(
    globalThis.crypto?.subtle,
    "Project verification requires a secure context with Web Crypto.",
  );
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return "sha256-" + Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("");
}

function readFiles(input: unknown, entry: string) {
  check(Array.isArray(input) && input.length <= 256, "Invalid project file count.");
  const files = new Map<string, Uint8Array>();
  const directories = new Set<string>();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let source: string | undefined;
  let remaining = DEFAULT_RUNTIME_LIMITS.maxOutputBytes;
  for (const item of input) {
    const { path, data } = record(item);
    check(
      typeof path === "string" && path.length <= 255 && !/[\\:\p{Cc}]/u.test(path),
      "Invalid project path.",
    );
    const parts = path.split("/");
    check(
      parts.length <= 16 && parts.every((p) => p && p !== "." && p !== ".."),
      "Invalid project path.",
    );
    check(!files.has(path) && !directories.has(path), "Duplicate project path.");
    let parent = "";
    for (const part of parts.slice(0, -1)) {
      parent = parent ? parent + "/" + part : part;
      check(!files.has(parent), "Project file conflicts with directory.");
      directories.add(parent);
    }
    check(
      typeof data === "string" &&
        data.length <= Math.ceil(remaining / 3) * 4 &&
        isCanonicalBase64(data),
      "Invalid or oversized project file.",
    );
    const binary = atob(data);
    remaining -= binary.length;
    check(remaining >= 0, "Project file byte limit exceeded.");
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    if (/\.r$/iu.test(path)) {
      const text = decoder.decode(bytes);
      check(!text.includes("\0"), "NUL in R source.");
      if (path === entry) source = text;
    }
    files.set(path, bytes);
  }
  check(source !== undefined, "Missing project entry script.");
  return { files, directories, source };
}

// Both producer and consumer hash the compact JSON in original property order.
// Check the package payload itself, then reconstruct the required edges from DESCRIPTION.
async function readPackages(input: unknown, lock: Record<string, unknown>) {
  const pins = lock.packages;
  check(
    lock.format === "nativr-package-lock" &&
      lock.formatVersion === 1 &&
      Array.isArray(input) &&
      input.length <= 128 &&
      Array.isArray(pins) &&
      input.length === pins.length,
    "Invalid project package lock.",
  );
  const provided = record(lock.providedPackages);
  const core = new Set([
    "R",
    "base",
    "stats",
    "graphics",
    "grDevices",
    "methods",
    "utils",
    "tools",
  ]);
  check(
    Object.keys(provided).length === core.size &&
      [...core].every((name) => provided[name] === "4.6.1"),
    "Unsupported runtime dependency lock.",
  );
  const versions = new Map<string, string>();
  const bundles: PureRPackageBundle[] = [];
  for (let i = 0; i < input.length; i++) {
    const pin = record(pins[i]);
    const { integrity, ...artifact } = record(input[i]);
    const info = record(artifact.package);
    const bundle = record(artifact.bundle);
    const { name, version } = pin;
    check(
      artifact.format === "nativr-pure-r-package" &&
        artifact.formatVersion === 1 &&
        record(artifact.compatibility).packaging === "ready" &&
        typeof name === "string" &&
        !versions.has(name) &&
        !core.has(name) &&
        typeof version === "string" &&
        version.length <= 128 &&
        /^\d+(?:[.-]\d+)*$/u.test(version) &&
        info.name === name &&
        info.version === version &&
        typeof bundle.description === "string",
      "Invalid or conflicting project package.",
    );
    const hash = record(integrity);
    check(
      hash.algorithm === "sha256" &&
        typeof hash.value === "string" &&
        pin.integrity === "sha256-" + hash.value &&
        pin.integrity === (await digest(artifact)),
      `Package '${name}' failed integrity verification.`,
    );
    const fields = parseDescription(bundle.description);
    check(
      fields.get("Package") === name && fields.get("Version") === version,
      "Package identity does not match lock.",
    );
    const edges: string[] = [];
    for (const kind of ["Depends", "Imports"] as const) {
      for (const dep of parseDependencies(fields.get(kind), kind)) {
        const supplied = versions.get(dep.package);
        const available = supplied ?? provided[dep.package];
        check(
          typeof available === "string" &&
            (dep.constraint?.version.length ?? 0) <= 128 &&
            runtimePackageDependencySatisfied(available, dep),
          `Unsatisfied dependency '${dep.package}' for '${name}'.`,
        );
        if (supplied) edges.push(dep.package);
      }
    }
    check(
      JSON.stringify(pin.dependencies) === JSON.stringify(edges.sort()),
      `Invalid dependency lock for '${name}'.`,
    );
    versions.set(name, version);
    // createR snapshots, validates and compiles the actual source and resource records.
    bundles.push(bundle as unknown as PureRPackageBundle);
  }
  check(
    JSON.stringify(lock.roots) === JSON.stringify([...versions.keys()].sort()),
    "Invalid project package roots.",
  );
  return {
    bundles,
    packages: Object.freeze([...versions].map(([name, version]) => name + "@" + version)),
  };
}

/** Validate a local project before allocating a session. Opening never runs its entry script. */
export async function openProject(
  input: string | Uint8Array,
  options: OpenProjectOptions = {},
): Promise<NativRProject> {
  check(
    typeof input === "string"
      ? input.length <= MAX_PROJECT_BYTES &&
          new TextEncoder().encode(input).length <= MAX_PROJECT_BYTES
      : input instanceof Uint8Array && input.byteLength <= MAX_PROJECT_BYTES,
    "Invalid or oversized project bundle.",
  );
  const text =
    typeof input === "string" ? input : new TextDecoder("utf-8", { fatal: true }).decode(input);
  const { integrity, ...payload } = record(JSON.parse(text));
  const { entry } = payload;
  check(
    payload.format === "nativr-project" && payload.formatVersion === 1 && typeof entry === "string",
    "Unsupported project bundle.",
  );
  check(
    typeof integrity === "string" &&
      (options.expectedIntegrity === undefined || integrity === options.expectedIntegrity) &&
      integrity === (await digest(payload)),
    "Project integrity verification failed.",
  );
  const { files, directories, source } = readFiles(payload.files, entry);
  const { bundles, packages } = await readPackages(payload.artifacts, record(payload.lock));

  // Deliberately allow no host adapters or package overrides from either JSON or JS options.
  const session = await createR({
    execution: options.execution ?? "worker",
    ...(options.assets ? { assets: options.assets } : {}),
    ...(options.timeoutMs !== undefined ? { timeoutMs: options.timeoutMs } : {}),
    packages: bundles,
  });
  let dirty = false;
  let busy = false;
  let disposed = false;
  let interruption: Promise<void> | undefined;
  function active() {
    if (disposed) throw new NativRError("NRS5001", "Project disposed.");
    if (interruption) throw new NativRError("NRL4005", "Project interrupted.");
  }
  async function mount() {
    for (const directory of directories) {
      active();
      check(await session.call("dir.create", directory), `Cannot create '${directory}'.`);
    }
    for (const [path, bytes] of files) {
      active();
      await session.call("writeBin", { __nativr__: "raw", bytes }, path);
    }
    dirty = false;
  }
  try {
    await mount();
  } catch (error) {
    await session.dispose();
    throw error;
  }
  async function exclusive<T>(operation: () => Promise<T>) {
    active();
    check(!busy, "Project is busy.");
    busy = true;
    try {
      return await operation();
    } finally {
      busy = false;
    }
  }
  async function restore() {
    dirty = true;
    await session.reset();
    await mount();
  }
  return Object.freeze({
    entry,
    source,
    files: Object.freeze([...files.keys()]),
    packages,
    integrity,
    run: () =>
      exclusive(async () => {
        if (dirty) await restore();
        active();
        dirty = true;
        // Keep a final closure in R, just as the standalone script host does.
        return session.evalDetailed(source + "\n;base::invisible(NULL)", {
          printVisibleTopLevel: true,
        });
      }),
    reset: () => exclusive(restore),
    async interrupt() {
      if (interruption) return interruption;
      active();
      if (!busy) return;
      dirty = true;
      interruption = session.interrupt();
      try {
        await interruption;
      } finally {
        interruption = undefined;
      }
    },
    async dispose() {
      if (disposed) return;
      disposed = true;
      await session.dispose();
    },
  });
}
