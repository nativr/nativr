// Local development host. Only the host reads user-selected inputs. No filesystem
// or network capability is passed to the R session.
import { existsSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";

function diagnostic(message) {
  writeFileSync(2, message + "\n");
}

const usage = "Usage: pnpm run:r [--package PATH]... FILE.R [MORE.R ...]";

async function main() {
  const { values, positionals } = parseArgs({
    options: {
      package: { type: "string", multiple: true, default: [] },
      help: { type: "boolean", short: "h" },
    },
    allowPositionals: true,
  });
  if (values.help) {
    writeFileSync(1, usage + "\n");
    writeFileSync(
      1,
      "Run files in order in one session. Supply local pure-R directories, source archives or NativR JSON artifacts with --package.\n",
    );
    return;
  }
  if (!positionals.length) throw new Error(usage);
  if (existsSync(new URL("../packages/nativr/dist/api.js", import.meta.url)))
    throw new Error("TypeScript output detected. Run pnpm build to restore the browser bundle.");
  const { createR } = await import("../packages/nativr/dist/index.js");
  let packages = [];
  if (values.package.length) {
    const artifacts = [];
    const { packPackage, verifyPackageArtifact, resolvePackageArtifacts } =
      await import("../packages/package-tools/dist/index.js");
    for (const filename of values.package) {
      try {
        const artifact = filename.toLowerCase().endsWith(".json")
          ? JSON.parse(await readFile(filename, "utf8"))
          : await packPackage(filename);
        if (!verifyPackageArtifact(artifact))
          throw new Error("Package artifact failed integrity verification.");
        artifacts.push(artifact);
      } catch (error) {
        throw new Error(filename + ": " + error.message, { cause: error });
      }
    }
    packages = resolvePackageArtifacts(artifacts).bundles;
  }
  const wasm = async (name) => {
    const bytes = await readFile(
      new URL("../packages/nativr/dist/assets/" + name + ".wasm", import.meta.url),
    );
    return new URL("data:application/wasm;base64," + bytes.toString("base64"));
  };
  const runtime = await createR({
    execution: "inline",
    packages,
    assets: {
      treeSitterRuntimeWasm: await wasm("web-tree-sitter"),
      rGrammarWasm: await wasm("tree-sitter-r"),
      elementaryWasm: await wasm("elementary"),
    },
  });
  try {
    for (const filename of positionals) {
      let code;
      try {
        code = await readFile(filename, "utf8");
        // Keep the file's final value (possibly a closure) inside R. A separator
        // prevents the sentinel from completing an unfinished assignment.
        const result = await runtime.evalDetailed(code + "\n;base::invisible(NULL)", {
          printVisibleTopLevel: true,
        });
        for (const event of result.output) {
          writeFileSync(event.stream === "stdout" ? 1 : 2, event.text);
        }
        for (const warning of result.warnings)
          diagnostic(filename + ": warning: " + warning.message);
      } catch (error) {
        const line =
          code && error.span?.start.offset >= code.length ? "EOF" : error.span?.start.line;
        const location = filename + (line === undefined ? "" : ":" + line);
        throw new Error(location + ": " + (error.code ? error.code + " " : "") + error.message, {
          cause: error,
        });
      }
    }
  } finally {
    await runtime.dispose();
  }
}

main().catch((error) => {
  diagnostic(error.message);
  if (error.code === "ERR_MODULE_NOT_FOUND")
    diagnostic("Build the workspace first with pnpm build.");
  process.exitCode = 1;
});
