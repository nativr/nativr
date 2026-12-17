import { createHash } from "node:crypto";
import { lstat, readFile, realpath } from "node:fs/promises";
import path from "node:path";

import { validatePackageName } from "./dcf.js";
import { installPackagesFromRepository } from "./repository.js";
import { DEFAULT_PROVIDED_PACKAGES, resolvePackageArtifacts } from "./resolve.js";
import type {
  NativRPackageArtifact,
  RepositoryInstallOptions,
  ResolvedPackageSet,
} from "./types.js";

export interface ProjectPackOptions {
  /** Relative to the project root, included automatically. */
  readonly entry?: string;
  /** Additional explicitly selected regular files, relative to the project root. */
  readonly files?: readonly string[];
  /** Local package directories, archives or verified v1 artifacts, relative to the caller. */
  readonly packages?: readonly string[];
  /** Explicit build-time repository access. Omit for an entirely local build. */
  readonly install?: Pick<
    RepositoryInstallOptions,
    "repository" | "expectedIndexIntegrity" | "fetch"
  > & {
    readonly names: readonly string[];
  };
}

export interface ProjectBundle {
  readonly format: "nativr-project";
  readonly formatVersion: 1;
  readonly entry: string;
  readonly files: readonly { readonly path: string; readonly data: string }[];
  readonly lock: ResolvedPackageSet["lock"];
  readonly artifacts: readonly NativRPackageArtifact[];
  /** Digest of the repository index, when a repository was used at build time. */
  readonly indexIntegrity?: string;
  readonly integrity: string;
}

const MAX_BUNDLE_BYTES = 16 * 1024 * 1024;

// Never crawl a directory implicitly. Only explicitly selected files enter the project.
async function projectFile(root: string, name: string, remaining: number): Promise<Buffer> {
  const parts = name.split("/");
  if (
    name.length > 255 ||
    parts.length > 16 ||
    /[\\:\p{Cc}]/u.test(name) ||
    parts.some((part) => !part || part === "." || part === "..")
  )
    throw new Error(`Invalid project path '${name}'.`);
  let current = root;
  for (const part of parts) {
    current = path.join(current, part);
    if ((await lstat(current)).isSymbolicLink())
      throw new Error(`Project symlink rejected at '${name}'.`);
  }
  const info = await lstat(current);
  if (!info.isFile() || info.size > remaining)
    throw new Error(`Expected a regular file within the project byte limit at '${name}'.`);
  const bytes = await readFile(current);
  if (bytes.length > remaining) throw new Error("Project file byte limit exceeded.");
  if (/\.r$/iu.test(name)) {
    const source = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (source.includes("\0")) throw new Error(`NUL in R source '${name}'.`);
  }
  return bytes;
}

/** Build a portable, deterministic, self-contained project for an interactive-safe session. */
export async function packProject(
  directory: string,
  options: ProjectPackOptions = {},
): Promise<ProjectBundle> {
  const root = await realpath(directory);
  const entry = options.entry ?? "main.R";
  if (!/\.r$/iu.test(entry)) throw new Error("The project entry must be an R script.");
  const paths = [entry, ...(options.files ?? [])].sort();
  if (paths.length > 256 || new Set(paths).size !== paths.length)
    throw new Error("Duplicate project file or more than 256 files.");
  const files = [];
  let remaining = 1_000_000;
  for (const name of paths) {
    const bytes = await projectFile(root, name, remaining);
    remaining -= bytes.length;
    files.push({ path: name, data: bytes.toString("base64") });
  }

  const inputs = options.packages ?? [];
  const install = options.install;
  if (inputs.length + (install?.names.length ?? 0) > 128)
    throw new Error("Project package count exceeds 128.");
  const artifacts: NativRPackageArtifact[] = [];
  const { packPackage, verifyPackageArtifact } = await import("./index.js");
  const versions = new Map<string, string>();
  let total = Buffer.byteLength(JSON.stringify(files));
  for (const input of inputs) {
    let artifact: unknown;
    if (/\.json$/iu.test(input)) {
      if ((await lstat(input)).size > MAX_BUNDLE_BYTES)
        throw new Error("Package artifact too large.");
      artifact = JSON.parse(await readFile(input, "utf8"));
    } else {
      artifact = await packPackage(input);
    }
    if (!verifyPackageArtifact(artifact))
      throw new Error(`Package artifact '${input}' failed verification.`);
    const { name, version } = artifact.package;
    if (Object.hasOwn(DEFAULT_PROVIDED_PACKAGES, name) || versions.has(name))
      throw new Error(`Conflicting project package '${name}'.`);
    versions.set(name, version);
    total += Buffer.byteLength(JSON.stringify(artifact));
    if (total >= MAX_BUNDLE_BYTES) throw new Error("Project bundle too large.");
    artifacts.push(artifact);
  }
  let indexIntegrity: string | undefined;
  if (install !== undefined) {
    const requested = new Set<string>();
    for (const name of install.names) {
      validatePackageName(name);
      if (
        requested.has(name) ||
        versions.has(name) ||
        Object.hasOwn(DEFAULT_PROVIDED_PACKAGES, name)
      )
        throw new Error(`Invalid or conflicting repository package '${name}'.`);
      requested.add(name);
    }
    // Only locally verified packages can satisfy a repository dependency. The final
    // resolution below includes all artifacts and checks edges in both directions.
    const installed = await installPackagesFromRepository(install.names, {
      ...(install.repository === undefined ? {} : { repository: install.repository }),
      ...(install.expectedIndexIntegrity === undefined
        ? {}
        : { expectedIndexIntegrity: install.expectedIndexIntegrity }),
      ...(install.fetch === undefined ? {} : { fetch: install.fetch }),
      maxPackages: 128 - artifacts.length,
      maxArtifactBytes: MAX_BUNDLE_BYTES - total,
      providedPackages: Object.fromEntries(versions),
    });
    for (const artifact of installed.artifacts) {
      if (!verifyPackageArtifact(artifact))
        throw new Error("Repository artifact failed verification.");
      if (Object.hasOwn(DEFAULT_PROVIDED_PACKAGES, artifact.package.name))
        throw new Error(`Conflicting project package '${artifact.package.name}'.`);
      artifacts.push(artifact);
    }
    indexIntegrity = installed.indexIntegrity;
  }
  const resolved = resolvePackageArtifacts(artifacts);
  const payload = {
    format: "nativr-project" as const,
    formatVersion: 1 as const,
    entry,
    files,
    lock: resolved.lock,
    artifacts: resolved.artifacts,
    ...(indexIntegrity === undefined ? {} : { indexIntegrity }),
  };
  const integrity = "sha256-" + createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  const bundle = { ...payload, integrity };
  if (Buffer.byteLength(JSON.stringify(bundle)) > MAX_BUNDLE_BYTES)
    throw new Error("Project bundle too large.");
  return bundle;
}
