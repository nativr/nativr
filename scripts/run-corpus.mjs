// Local execution diagnostics only. No native oracle comparison or corpus tier changes.
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createR } from "../packages/nativr/dist/index.js";
import {
  packPackage,
  resolvePackageArtifacts,
  runPackageExamples,
  verifyPackageArtifact,
} from "../packages/package-tools/dist/index.js";
import { installBundledWorker } from "./lib/bundled-worker.mjs";
import { probePackageTests } from "./lib/corpus-tests.mjs";
import { SETTINGS, verifyArchive } from "./lib/package-evidence.mjs";

const [mode, directory] = process.argv.slice(2);
if (!["tests", "examples"].includes(mode) || !directory || process.argv.length !== 4)
  throw new Error("Usage: pnpm corpus:examples DIR or pnpm corpus:tests DIR");
const root = fileURLToPath(new URL("../", import.meta.url));
const corpus = JSON.parse(
  await readFile(path.join(root, "compatibility/package-corpus.json"), "utf8"),
);
const pins = corpus.packages.filter(
  (pin) => pin.partition === "development" || pin.partition === "regression",
);
if (!pins.length) throw new Error("No development or regression packages.");
const snapshot = await mkdtemp(path.join(os.tmpdir(), "nativr-corpus-"));
const archive = (pin) => path.join(snapshot, pin.package + "_" + pin.version + ".tar.gz");
try {
  const artifacts = [];
  // Verify every input before opening any session. Never enumerate the archive directory.
  for (const pin of pins) {
    const file = archive(pin);
    const bytes = await readFile(path.join(directory, path.basename(file)));
    verifyArchive(bytes, pin);
    await writeFile(file, bytes, { flag: "wx" });
    const artifact = await packPackage(file);
    if (
      !verifyPackageArtifact(artifact) ||
      artifact.package.name !== pin.package ||
      artifact.package.version !== pin.version ||
      artifact.integrity.value !== pin.artifactSha256
    )
      throw new Error("Artifact pin mismatch for " + pin.package);
    artifacts.push(artifact);
  }

  const assets = await installBundledWorker(path.join(root, "packages/nativr/dist"));
  for (const pin of pins) {
    const result = await probe(pin);
    console.log(JSON.stringify(result));
    if (
      result.outcome === "failed" ||
      result.outcome === "no-entrypoint" ||
      result.observations?.some((item) => item.savedOutput === "mismatch")
    )
      process.exitCode = 1;
  }

  async function probe(pin) {
    const name = pin.package;
    const report = {
      package: name,
      version: pin.version,
      partition: pin.partition,
      sourceSha256: pin.sourceSha256,
    };
    let stage = "resolve";
    let session;
    try {
      const { bundles, lock } = resolvePackageArtifacts(artifacts, { roots: [name] });
      report.packages = lock.packages;
      stage = "startup";
      session = await createR({
        assets,
        packages: bundles,
        runtimeProfile: "package-test",
        ...(mode === "tests"
          ? {
              timeoutMs: 600_000,
              limits: {
                maxSteps: SETTINGS.maxSteps,
                maxCallDepth: SETTINGS.maxCallDepth,
                maxVectorLength: SETTINGS.maxVectorLength,
                maxOutputBytes: SETTINGS.maxOutputBytes,
                maxPackageResourceBytes: SETTINGS.maxPackageResourceBytes,
              },
            }
          : { timeoutMs: 45_000 }),
      });
      const audit = {
        expectedPackage: { name, version: pin.version },
        expectedSourceSha256: pin.sourceSha256,
      };
      if (mode === "tests") {
        stage = "tests";
        return { ...report, ...(await probePackageTests(session, archive(pin), audit)) };
      }
      stage = "namespace";
      await session.eval(`loadNamespace(${JSON.stringify(name)}); invisible(NULL)`);
      stage = "attach";
      await session.eval(
        `library(${JSON.stringify(name)}); set.seed(${SETTINGS.rngSeed}); invisible(NULL)`,
      );
      stage = "examples";
      let code;
      const examples = await runPackageExamples(
        archive(pin),
        async (script) => {
          try {
            await session.evalDetailed(script.source + "\n;base::invisible(NULL)", {
              printVisibleTopLevel: true,
            });
          } catch (error) {
            code = error.code;
            throw error;
          }
        },
        audit,
      );
      const { executed, outcome, firstBlocker } = examples;
      return {
        ...report,
        outcome,
        completed: executed.filter((topic) => topic.status === "completed").length,
        firstBlocker: firstBlocker && {
          stage,
          path: firstBlocker.path,
          code: code ?? firstBlocker.code,
        },
      };
    } catch (error) {
      return { ...report, outcome: "failed", firstBlocker: { stage, code: error.code ?? "error" } };
    } finally {
      await session?.dispose();
    }
  }
} finally {
  await rm(snapshot, { recursive: true, force: true });
}
