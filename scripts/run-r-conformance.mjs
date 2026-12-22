import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  findRscript,
  parseRscriptArguments,
  probeRscriptVersion,
} from "./lib/rscript-discovery.mjs";

const rscript = await findRscript(parseRscriptArguments(process.argv.slice(2)));
if (rscript === undefined) {
  console.log(
    "SKIP optional R oracle: Rscript was not found by automatic discovery (PATH or standard Windows installations).",
  );
  process.exit(0);
}
await assertNormativeR(rscript);

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const cases = JSON.parse(
  await readFile(path.join(root, "conformance", "cases", "foundation.json"), "utf8"),
);
const { createR } = await import(
  pathToFileURL(path.join(root, "packages", "nativr", "dist", "index.js")).href
);
const assetRoot = path.join(root, "packages", "nativr", "dist", "assets");
const runtimeWasm = await readFile(path.join(assetRoot, "web-tree-sitter.wasm"));
const grammarWasm = await readFile(path.join(assetRoot, "tree-sitter-r.wasm"));
const bundledEntry = (
  await readFile(path.join(root, "packages", "nativr", "dist", "index.js"), "utf8")
).includes("./chunks/");
const runtime = await createR({
  execution: "inline",
  assets: {
    treeSitterRuntimeWasm: bundledEntry
      ? new URL(`data:application/wasm;base64,${runtimeWasm.toString("base64")}`)
      : pathToFileURL(path.join(assetRoot, "web-tree-sitter.wasm")),
    rGrammarWasm: bundledEntry
      ? new URL(`data:application/wasm;base64,${grammarWasm.toString("base64")}`)
      : pathToFileURL(path.join(assetRoot, "tree-sitter-r.wasm")),
    // RFC-0007: evidence runs use the correctly rounded module, as browser sessions do.
    elementaryWasm: new URL(
      `data:application/wasm;base64,${(await readFile(path.join(assetRoot, "elementary.wasm"))).toString("base64")}`,
    ),
  },
});
let failures = 0;
const filter = process.env.NATIVR_CONFORMANCE_FILTER;
const oracleCases = cases.filter(
  (testCase) =>
    testCase.rOracle !== false && (filter === undefined || testCase.id.includes(filter)),
);

if (oracleCases.length === 0) throw new Error("No matching live R conformance cases.");

try {
  for (const testCase of oracleCases) {
    let actual;
    try {
      await runtime.reset();
      const nativr = await runtime.evalDetailed(testCase.code);
      actual = snapshotCanonical(
        nativr.raw,
        nativr.visible,
        nativr.warnings.length > 0,
        testCase.rOracleIgnoreOutput === true
          ? ""
          : nativr.output.map((event) => event.text).join(""),
      );
    } catch (error) {
      failures += 1;
      console.error(`FAIL ${testCase.id}\n  NativR observation error: ${String(error)}`);
      continue;
    }

    let oracle;
    try {
      oracle = await runOracle(
        testCase.code,
        testCase.rOracleWithoutCallingHandlers === true,
        testCase.rOracleIgnoreOutput === true,
        testCase.rOracleWithoutSinks === true,
        testCase.rOracleUtf8 === true,
        testCase.rOracleTopLevel === true,
      );
    } catch (error) {
      failures += 1;
      console.error(`FAIL ${testCase.id}\n  R oracle error: ${String(error)}`);
      continue;
    }

    if (!canonicalEqual(actual, oracle, testCase.tolerance)) {
      failures += 1;
      console.error(
        `FAIL ${testCase.id}\n  R:      ${JSON.stringify(oracle)}\n  NativR: ${JSON.stringify(actual)}`,
      );
    } else {
      console.log(`PASS ${testCase.id}`);
    }
  }
} finally {
  await runtime.dispose();
}
const nativrOnly = cases.filter((testCase) => testCase.rOracle === false).length;
const unselected = cases.length - nativrOnly - oracleCases.length;
console.log(
  `Live R oracle: ${oracleCases.length - failures}/${oracleCases.length} passed; ${nativrOnly} NativR-only, ${unselected} unselected.`,
);
if (failures > 0) process.exitCode = 1;

function runOracle(
  code,
  withoutCallingHandlers = false,
  ignoreOutput = false,
  withoutSinks = false,
  utf8 = false,
  topLevel = false,
) {
  const conditionSetup = withoutCallingHandlers
    ? "before_warnings <- warnings();"
    : "warnings <- character();";
  // Each case already has a private process. Evaluate in its global environment so
  // S3 lookup, setMethod() and assignments see the same bindings as an R session.
  // A top-level observation of nargs() also needs to avoid the eval() frame.
  // Handler-sensitive cases need a top-level warning flush between evaluation
  // and warnings(). Keep their bindings private from the top-level recorder.
  const program = topLevel
    ? `{\n${code}\n}`
    : withoutCallingHandlers
      ? 'eval(parse(text = Sys.getenv("NATIVR_CASE")), envir = new.env(parent=globalenv()))'
      : 'eval(parse(text = Sys.getenv("NATIVR_CASE")), envir = globalenv())';
  const evaluation = withoutCallingHandlers
    ? `result <- withVisible(${program}); warning_seen <- !identical(before_warnings, warnings());`
    : `result <- withVisible(withCallingHandlers(${program}, warning = function(w) { warnings <<- c(warnings, conditionMessage(w)); invokeRestart("muffleWarning") })); warning_seen <- length(warnings) > 0;`;
  const outputSetup = withoutSinks
    ? 'output <- "";'
    : 'output_path <- tempfile(); output_connection <- file(output_path, open = "wt", encoding = "UTF-8"); sink(output_connection, type = "output"); sink(output_connection, type = "message");';
  const outputTeardown = withoutSinks
    ? ""
    : 'sink(type = "message"); sink(type = "output"); close(output_connection); output_size <- file.info(output_path)$size; output <- if (output_size > 0L) readChar(output_path, nchars = output_size, useBytes = TRUE) else ""; unlink(output_path); output <- gsub("\\r\\n", "\\n", output, fixed = TRUE);';
  const wrapper = [
    'invisible(suppressWarnings(Sys.setlocale("LC_ALL", "C")));',
    utf8 ? 'stopifnot(nzchar(Sys.setlocale("LC_CTYPE", "C.UTF-8")));' : "",
    "options(device = function(width=7, height=7, ...) pdf(NULL, width=width, height=height));",
    topLevel || withoutCallingHandlers ? "" : "local({",

    conditionSetup,
    outputSetup,
    withoutCallingHandlers || withoutSinks
      ? evaluation
      : `tryCatch({ ${evaluation} }, error=function(e) { sink(type="message"); sink(type="output"); stop(e) });`,
    outputTeardown,
    'output_hex <- paste(sprintf("%02x", as.integer(charToRaw(enc2utf8(output)))), collapse = "");',
    "value <- result$value;",
    'encode <- function(x) { vapply(seq_along(x), function(i) { if (typeof(x) == "list") paste(typeof(x[[i]]), length(x[[i]]), paste(encode_hex(x[[i]]), collapse=","), sep=":") else if (is.na(x[[i]])) "NA" else if (is.complex(x[[i]])) paste(format(Re(x[[i]]), scientific = FALSE, trim = TRUE, digits = 17), format(Im(x[[i]]), scientific = FALSE, trim = TRUE, digits = 17), sep = ":") else if (is.nan(x[[i]])) "NaN" else if (is.logical(x[[i]])) if (x[[i]]) "TRUE" else "FALSE" else if (is.character(x[[i]])) gsub("\\r\\n", "\\n", x[[i]], fixed = TRUE) else format(x[[i]], scientific = FALSE, trim = TRUE, digits = 17) }, character(1)) };',
    'encode_hex <- function(x) { vapply(encode(x), function(item) paste(sprintf("%02x", as.integer(charToRaw(enc2utf8(item)))), collapse = ""), character(1), USE.NAMES = FALSE) };',
    'cat(typeof(value), length(value), if (result$visible) "1" else "0", paste(encode_hex(value), collapse = ","), if (warning_seen) "1" else "0", output_hex, sep = "\\t")',
    topLevel || withoutCallingHandlers ? "" : "})",
  ].join(" ");
  return new Promise((resolve, reject) => {
    // Rscript 4.6 on Windows can crash when a multiline `-e` argument starts with a newline.
    const child = spawn(rscript, ["--vanilla", "-e", wrapper], {
      env: { ...process.env, NATIVR_CASE: code },
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    // Wait for "close" so both pipes have drained before the observation is parsed.
    child.on("close", (status, signal) => {
      if (status !== 0) {
        // Keep process-level failures diagnosable when Rscript exits without writing stderr.
        reject(
          new Error(
            `R oracle failed (status ${String(status)}, signal ${String(signal)}, ${stdout.length} stdout chars): ${stderr}`,
          ),
        );
        return;
      }
      const [type, length, visible, valueHexes, warned, outputHex = ""] = stdout.trim().split("\t");
      const declaredLength = Number(length);
      resolve({
        type,
        length: declaredLength,
        visible: visible === "1",
        values: decodeValues(type, declaredLength, valueHexes),
        warned: warned === "1",
        output: ignoreOutput ? "" : Buffer.from(outputHex, "hex").toString("utf8"),
      });
    });
  });
}

function decodeValues(type, length, encoded) {
  if (length === 0) return [];
  return encoded.split(",").map((hex) => {
    const token = Buffer.from(hex, "hex").toString("utf8");
    if (type !== "list") return token;
    const [childType, size, contents] = token.split(":");
    return {
      type: childType,
      length: Number(size),
      values: decodeValues(childType, Number(size), contents),
    };
  });
}

function snapshotCanonical(snapshot, visible, warned, output) {
  if (snapshot.type === "null") {
    return { type: "NULL", length: 0, visible, values: [], warned, output };
  }
  if (snapshot.type === "list") {
    const values = snapshot.values.map((item) => snapshotCanonical(item));
    return { type: "list", length: values.length, values, visible, warned, output };
  }
  if (snapshot.type === "complex") {
    const values = [];
    for (let index = 0; index < snapshot.real.length; index += 1) {
      if (snapshot.missing?.[index] === 1) values.push("NA");
      else values.push(`${String(snapshot.real[index])}:${String(snapshot.imaginary[index])}`);
    }
    return { type: snapshot.type, length: snapshot.real.length, visible, values, warned, output };
  }
  const values = [];
  for (let index = 0; index < snapshot.values.length; index += 1) {
    if (snapshot.missing?.[index] === 1) values.push("NA");
    else if (snapshot.type === "double" && Number.isNaN(snapshot.values[index])) values.push("NaN");
    else if (snapshot.type === "logical")
      values.push(snapshot.values[index] === 1 ? "TRUE" : "FALSE");
    else values.push(String(snapshot.values[index]));
  }
  return { type: snapshot.type, length: snapshot.values.length, visible, values, warned, output };
}

function canonicalEqual(actual, oracle, tolerance = { absolute: 0, relative: 0 }) {
  if (
    actual.type !== oracle.type ||
    actual.length !== oracle.length ||
    actual.visible !== oracle.visible ||
    actual.warned !== oracle.warned ||
    actual.output !== oracle.output ||
    actual.values.length !== oracle.values.length
  ) {
    return false;
  }
  if (actual.type === "list") {
    return actual.values.every((value, index) =>
      canonicalEqual(value, oracle.values[index], tolerance),
    );
  }
  if (actual.type === "double" || actual.type === "integer") {
    return actual.values.every((value, index) =>
      numericTokenEqual(value, oracle.values[index], tolerance),
    );
  }
  if (actual.type === "complex") {
    return actual.values.every((value, index) => {
      const oracleValue = oracle.values[index];
      if (value === "NA" || oracleValue === "NA") return value === oracleValue;
      const [actualReal, actualImaginary] = value.split(":");
      const [oracleReal, oracleImaginary] = oracleValue.split(":");
      return (
        numericTokenEqual(actualReal, oracleReal, tolerance) &&
        numericTokenEqual(actualImaginary, oracleImaginary, tolerance)
      );
    });
  }
  return actual.values.every((value, index) => value === oracle.values[index]);
}

function numericTokenEqual(actual, oracle, tolerance) {
  if (actual === oracle) return true;
  if (actual === undefined || oracle === undefined) return false;
  if (actual === "NA" || oracle === "NA" || actual === "NaN" || oracle === "NaN") return false;
  const actualNumber = parseCanonicalNumber(actual);
  const oracleNumber = parseCanonicalNumber(oracle);
  if (actualNumber === oracleNumber) return true;
  if (!Number.isFinite(actualNumber) || !Number.isFinite(oracleNumber)) return false;
  const difference = Math.abs(actualNumber - oracleNumber);
  return (
    difference <=
    tolerance.absolute +
      tolerance.relative * Math.max(Math.abs(actualNumber), Math.abs(oracleNumber))
  );
}

function parseCanonicalNumber(value) {
  if (value === "Inf") return Number.POSITIVE_INFINITY;
  if (value === "-Inf") return Number.NEGATIVE_INFINITY;
  return Number(value);
}

async function assertNormativeR(rscript) {
  const detected = await probeRscriptVersion(rscript);
  if (detected === "4.6.1" || process.env.NATIVR_ALLOW_NON_NORMATIVE_R === "1") return;
  throw new Error(
    `The release-gating oracle requires GNU R 4.6.1; found ${detected}. Set NATIVR_ALLOW_NON_NORMATIVE_R=1 only for advisory local investigation.`,
  );
}
