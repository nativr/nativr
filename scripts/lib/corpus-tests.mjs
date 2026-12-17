import {
  comparePackageSavedOutput,
  DEFAULT_PACKAGE_PACK_LIMITS,
  runPackageTests,
} from "../../packages/package-tools/dist/index.js";
import { readPackageSource } from "../../packages/package-tools/dist/source.js";
import { SETTINGS } from "./package-evidence.mjs";
import { preparePackageDirectory, selectTestFixtures } from "./package-fixtures.mjs";

// The caller owns a fresh package-test Worker with the dependency lock installed.
// Tests control their own library calls. Keep captured text and source out of the log.
export async function probePackageTests(session, archive, audit) {
  const observations = [];
  let fixtures;
  let stage = "tests";
  let code;
  let missingPackage;
  const result = await runPackageTests(
    archive,
    async (script) => {
      try {
        if (observations.length) {
          stage = "reset";
          await session.reset();
        }
        stage = "fixtures";
        fixtures ??= selectTestFixtures(
          await readPackageSource(archive, DEFAULT_PACKAGE_PACK_LIMITS),
        );
        await preparePackageDirectory(session, fixtures);
        stage = "seed";
        await session.eval(
          `set.seed(${SETTINGS.rngSeed}L, kind = "Mersenne-Twister", normal.kind = "Inversion", sample.kind = "Rejection"); invisible(NULL)`,
        );
        stage = "tests";
        const capture = await session.evalDetailed(script.source + "\n;base::invisible(NULL)", {
          printVisibleTopLevel: true,
          topLevelErrorHandling: "option",
        });
        stage = "saved-output";
        const output = script.expectedOutput && capture.output.map((event) => event.text).join("");
        const compare = (comparison) =>
          output === undefined
            ? "no-expectation"
            : comparePackageSavedOutput(script, output, {
                policyVersion: 1,
                expectedFormat: "rout-save-source-echo",
                comparison,
              }).outcome;
        observations.push({
          path: script.path,
          recoveredErrors: capture.topLevelErrors.map((error) => error.code),
          warnings: capture.warnings.length,
          savedOutput: compare("exact-text"),
          displayWhitespace: compare("display-whitespace"),
        });
      } catch (error) {
        code = error.code;
        const name = error.details?.package;
        if (code === "NRE2221" && typeof name === "string" && /^[a-z][a-z0-9.]*$/iu.test(name))
          missingPackage = name;
        throw error;
      }
    },
    audit,
  );
  const { outcome, firstBlocker, entrypoints, nestedRFiles, outputExpectations } = result;
  return {
    outcome,
    entrypoints: entrypoints.length,
    nestedRFiles: nestedRFiles.length,
    outputExpectations: outputExpectations.length,
    completed: observations.length,
    observations,
    firstBlocker: firstBlocker && {
      stage,
      path: firstBlocker.path,
      code: code ?? firstBlocker.code,
      ...(missingPackage && { missingPackage }),
    },
  };
}
