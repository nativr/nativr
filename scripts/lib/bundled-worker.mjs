// Exercise the bundled R standard library without starting a server. The adapter
// only translates Worker transport. The Worker entry and its imports run unchanged.
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Worker, parentPort, workerData } from "node:worker_threads";

if (parentPort) {
  globalThis.addEventListener = (type, listener) =>
    parentPort.on(type, (data) => listener({ data }));
  globalThis.postMessage = (message, transfer) => parentPort.postMessage(message, transfer);
  await import(workerData);
}

export async function installBundledWorker(dist) {
  if ((await readdir(dist)).includes("api.js"))
    throw new Error("TypeScript output detected. Run pnpm build to restore the browser bundle.");
  const files = await readdir(path.join(dist, "assets"));
  const entries = files.filter((file) => /^worker-entry-[\w-]+\.js$/u.test(file));
  assert.equal(entries.length, 1, "Expected one Worker entry");
  async function wasm(name) {
    const filename = name + ".wasm";
    const bytes = await readFile(
      files.includes(filename)
        ? path.join(dist, "assets", filename)
        : new URL("../../packages/nativr/src/assets/" + filename, import.meta.url),
    );
    return new URL("data:application/wasm;base64," + bytes.toString("base64"));
  }
  const assets = {
    worker: pathToFileURL(path.join(dist, "assets", entries[0])),
    treeSitterRuntimeWasm: await wasm("web-tree-sitter"),
    rGrammarWasm: await wasm("tree-sitter-r"),
    elementaryWasm: await wasm("elementary"),
  };
  globalThis.Worker = class extends Worker {
    constructor(url) {
      super(new URL(import.meta.url), { workerData: url.href });
    }
    addEventListener(type, listener) {
      this.on(type, (event) => listener(type === "message" ? { data: event } : event));
    }
  };
  return assets;
}
