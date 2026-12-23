import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import { installPackagesFromRepository } from "../src/index.js";

interface Pin {
  package: string;
  partition: string;
  version: string;
  sourceSha256: string;
  sourceUrl: string;
}

const corpus = JSON.parse(
  await readFile(new URL("../../../compatibility/package-corpus.json", import.meta.url), "utf8"),
) as { packages: Pin[] };
const pins = corpus.packages.filter((pin) => pin.partition !== "holdout");
const index = pins.map((pin) => `Package: ${pin.package}\nVersion: ${pin.version}\n`).join("\n");

// Keep the real installer, including dependency resolution, but serve the corpus snapshot
// instead of allowing a later CRAN release to replace the version under test.
export function installPinned(names: string[]) {
  return installPackagesFromRepository(names, {
    fetch: async (input) => {
      const url = new URL(input instanceof Request ? input.url : input);
      if (url.pathname.endsWith("/PACKAGES.gz")) return new Response(null, { status: 404 });
      if (url.pathname.endsWith("/PACKAGES")) return new Response(index);
      return new Response(new Uint8Array(await pinnedArchive(path.posix.basename(url.pathname))));
    },
  });
}

export async function pinnedArchive(filename: string) {
  const pin = pins.find((entry) => `${entry.package}_${entry.version}.tar.gz` === filename);
  if (!pin) throw new Error(`Missing corpus pin for ${filename}`);
  const directory = process.env.NATIVR_TEST_ARCHIVE_DIR;
  const cache = new URL("../../../.tmp/corpus-downloads/", import.meta.url);
  const file = directory ? path.join(directory, filename) : new URL(filename, cache);
  let bytes: Buffer;
  let downloaded = false;
  try {
    bytes = await readFile(file);
  } catch (error) {
    if (directory || !(error instanceof Error && "code" in error && error.code === "ENOENT"))
      throw error;
    bytes = await download(pin, filename);
    downloaded = true;
  }
  if (createHash("sha256").update(bytes).digest("hex") !== pin.sourceSha256) {
    throw new Error(`Archive digest mismatch for ${filename}`);
  }
  if (downloaded) {
    await mkdir(cache, { recursive: true });
    // Test files share this cache and run in parallel, so never expose a partial archive.
    const partial = new URL(`${filename}.${randomUUID()}.partial`, cache);
    await writeFile(partial, bytes);
    await rename(partial, file);
  }
  return bytes;
}

// Respect rate limits on the snapshot mirror. Only the same path on the primary
// CRAN server is eligible for fallback, with the same mandatory digest check.
async function request(url: URL) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (response.status !== 429 && response.status < 500) return response;
  await response.body?.cancel();
  const primary = new URL(url);
  primary.hostname = "cran.r-project.org";
  return fetch(primary, { signal: AbortSignal.timeout(30000) });
}

async function download(pin: Pin, filename: string) {
  const url = new URL(pin.sourceUrl);
  let response = await request(url);
  if (response.status === 404) {
    await response.body?.cancel();
    response = await request(new URL(`Archive/${pin.package}/${filename}`, url));
  }
  if (!response.ok || !response.body)
    throw new Error(`Cannot download ${filename} (${response.status})`);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks, size);
    size += value.byteLength;
    if (size > 64 * 1024 * 1024) {
      await reader.cancel();
      throw new Error(`Archive exceeds 64 MiB: ${filename}`);
    }
    chunks.push(value);
  }
}
