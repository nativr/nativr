#!/usr/bin/env node

import { writeFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import {
  inspectPackage,
  installPackagesFromRepository,
  packPackage,
  packProject,
  resolvePackageArtifacts,
  verifyPackageArtifact,
} from "./index.js";
import type { NativRPackageArtifact } from "./types.js";
import { PackageCompatibilityError } from "./types.js";

const [command, source, ...rest] = process.argv.slice(2);

try {
  if (command === "project") {
    if (!source) usage();
    const { values } = parseArgs({
      args: rest,
      options: {
        entry: { type: "string", default: "main.R" },
        file: { type: "string", multiple: true, default: [] },
        package: { type: "string", multiple: true, default: [] },
        install: { type: "string", multiple: true, default: [] },
        repository: { type: "string" },
        "expected-index-integrity": { type: "string" },
        output: { type: "string" },
      },
    });
    if (!values.output) usage();
    const pin = values["expected-index-integrity"];
    if (!values.install.length && (values.repository !== undefined || pin !== undefined))
      throw new Error("Project repository options require --install NAME.");
    const project = await packProject(source, {
      entry: values.entry,
      files: values.file,
      packages: values.package,
      ...(values.install.length
        ? {
            install: {
              names: values.install,
              ...(values.repository === undefined ? {} : { repository: values.repository }),
              ...(pin === undefined ? {} : { expectedIndexIntegrity: pin }),
            },
          }
        : {}),
    });
    await writeFile(values.output, JSON.stringify(project), { flag: "wx" });
    if (project.indexIntegrity) writeFileSync(1, `Repository index ${project.indexIntegrity}\n`);
    writeFileSync(
      1,
      `Wrote ${project.files.length} files and ${project.artifacts.length} packages to ${values.output}\n`,
    );
  } else if (command === "verify") {
    if (source === undefined) usage();
    const value: unknown = JSON.parse(await readFile(path.resolve(source), "utf8"));
    if (!verifyPackageArtifact(value))
      throw new Error("Artifact integrity or schema verification failed.");
    process.stdout.write(`Verified ${value.package.name} ${value.package.version}\n`);
  } else if (command === "resolve") {
    const outputIndex = rest.indexOf("--output");
    if (outputIndex >= 0 && outputIndex !== rest.length - 2) {
      throw new Error("--output must be the final option and requires one value.");
    }
    const output = outputIndex < 0 ? undefined : rest[outputIndex + 1];
    const inputs = [source, ...(outputIndex < 0 ? rest : rest.slice(0, outputIndex))].filter(
      (value): value is string => value !== undefined,
    );
    if (inputs.length === 0) usage();
    const artifacts: NativRPackageArtifact[] = [];
    for (const input of inputs) {
      const value: unknown = JSON.parse(await readFile(path.resolve(input), "utf8"));
      if (!verifyPackageArtifact(value))
        throw new Error(`Artifact '${input}' failed verification.`);
      artifacts.push(value);
    }
    const resolved = resolvePackageArtifacts(artifacts);
    const json = `${JSON.stringify({ lock: resolved.lock, bundles: resolved.bundles }, null, 2)}\n`;
    if (output === undefined) process.stdout.write(json);
    else {
      await writeFile(path.resolve(output), json, "utf8");
      process.stdout.write(`Wrote ${resolved.artifacts.length} resolved packages to ${output}\n`);
    }
  } else if (command === "install") {
    const parsed = parseInstallArguments([source, ...rest].filter(isString));
    if (parsed.packages.length === 0) usage();
    const installed = await installPackagesFromRepository(parsed.packages, {
      ...(parsed.repository === undefined ? {} : { repository: parsed.repository }),
      ...(parsed.expectedIndexIntegrity === undefined
        ? {}
        : { expectedIndexIntegrity: parsed.expectedIndexIntegrity }),
      includeSuggests: parsed.includeSuggests,
      ...(parsed.sourcePlatform === undefined
        ? {}
        : { pack: { sourcePlatform: parsed.sourcePlatform } }),
    });
    const json = `${JSON.stringify(
      {
        repository: installed.repository,
        indexIntegrity: installed.indexIntegrity,
        lock: installed.lock,
        bundles: installed.bundles,
      },
      null,
      2,
    )}\n`;
    if (parsed.output === undefined) process.stdout.write(json);
    else {
      await writeFile(path.resolve(parsed.output), json, "utf8");
      process.stdout.write(
        `Installed ${installed.artifacts.length} packages to ${parsed.output}\n`,
      );
    }
  } else if (command === "inspect" || command === "pack") {
    if (source === undefined) usage();
    const parsed = parsePackArguments(rest);
    const artifact =
      command === "inspect"
        ? await inspectPackage(source, {
            ...(parsed.sourcePlatform === undefined
              ? {}
              : { sourcePlatform: parsed.sourcePlatform }),
          })
        : await packPackage(source, {
            ...(parsed.sourcePlatform === undefined
              ? {}
              : { sourcePlatform: parsed.sourcePlatform }),
          });
    const json = `${JSON.stringify(artifact, null, 2)}\n`;
    if (parsed.output === undefined) process.stdout.write(json);
    else {
      await writeFile(path.resolve(parsed.output), json, "utf8");
      process.stdout.write(
        `Wrote ${artifact.package.name} ${artifact.package.version} to ${parsed.output}\n`,
      );
    }
  } else {
    usage();
  }
} catch (error) {
  if (error instanceof PackageCompatibilityError) {
    writeFileSync(
      2,
      `${error.message}\n${JSON.stringify(error.artifact.compatibility, null, 2)}\n`,
    );
  } else {
    writeFileSync(2, `${error instanceof Error ? error.message : String(error)}\n`);
  }
  process.exitCode = 1;
}

function usage(): never {
  throw new Error(
    "Usage: nativr-package project <directory> [--entry main.R] [--file relative-path]... [--package path]... [--install NAME]... [--repository URL] [--expected-index-integrity sha256-DIGEST] --output project.nativr.json\n" +
      "       nativr-package inspect <directory|package.tar.gz> [--source-platform unix|windows] [--output artifact.json]\n" +
      "       nativr-package pack <directory|package.tar.gz> [--source-platform unix|windows] [--output artifact.json]\n" +
      "       nativr-package resolve <artifact.json>... [--output package-set.json]\n" +
      "       nativr-package install <package>... [--repository URL] [--expected-index-integrity sha256-DIGEST] [--source-platform unix|windows] [--include-suggests] [--output package-set.json]\n" +
      "       nativr-package verify <artifact.json>",
  );
}

function parsePackArguments(arguments_: readonly string[]): {
  readonly output?: string;
  readonly sourcePlatform?: "unix" | "windows";
} {
  let output: string | undefined;
  let sourcePlatform: "unix" | "windows" | undefined;
  for (let index = 0; index < arguments_.length; index += 2) {
    const argument = arguments_[index] ?? "";
    const value = arguments_[index + 1];
    if (value === undefined) throw new Error(`${argument} requires one value.`);
    if (argument === "--output") output = value;
    else if (argument === "--source-platform") sourcePlatform = parseSourcePlatform(value);
    else throw new Error(`Unknown argument '${argument}'.`);
  }
  return {
    ...(output === undefined ? {} : { output }),
    ...(sourcePlatform === undefined ? {} : { sourcePlatform }),
  };
}

function parseInstallArguments(arguments_: readonly string[]): {
  readonly packages: readonly string[];
  readonly repository?: string;
  readonly expectedIndexIntegrity?: string;
  readonly output?: string;
  readonly sourcePlatform?: "unix" | "windows";
  readonly includeSuggests: boolean;
} {
  const packages: string[] = [];
  let repository: string | undefined;
  let expectedIndexIntegrity: string | undefined;
  let output: string | undefined;
  let sourcePlatform: "unix" | "windows" | undefined;
  let includeSuggests = false;
  for (let index = 0; index < arguments_.length; index += 1) {
    const argument = arguments_[index] ?? "";
    if (argument === "--include-suggests") {
      includeSuggests = true;
      continue;
    }
    if (
      argument === "--repository" ||
      argument === "--expected-index-integrity" ||
      argument === "--output" ||
      argument === "--source-platform"
    ) {
      const value = arguments_[index + 1];
      if (value === undefined || value.startsWith("--"))
        throw new Error(`${argument} requires one value.`);
      if (argument === "--repository") repository = value;
      else if (argument === "--expected-index-integrity") expectedIndexIntegrity = value;
      else if (argument === "--output") output = value;
      else sourcePlatform = parseSourcePlatform(value);
      index += 1;
      continue;
    }
    if (argument.startsWith("--")) throw new Error(`Unknown argument '${argument}'.`);
    packages.push(argument);
  }
  return {
    packages,
    ...(repository === undefined ? {} : { repository }),
    ...(expectedIndexIntegrity === undefined ? {} : { expectedIndexIntegrity }),
    ...(output === undefined ? {} : { output }),
    ...(sourcePlatform === undefined ? {} : { sourcePlatform }),
    includeSuggests,
  };
}

function parseSourcePlatform(value: string): "unix" | "windows" {
  if (value === "unix" || value === "windows") return value;
  throw new Error("--source-platform must be 'unix' or 'windows'.");
}

function isString(value: string | undefined): value is string {
  return value !== undefined;
}
