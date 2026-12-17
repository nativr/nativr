import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Include all lazy Worker chunks as well as the page and parser assets.
const dist = fileURLToPath(new URL("../apps/playground/dist/", import.meta.url));
const assets = (await readdir(path.join(dist, "assets")))
  .filter((file) => /\.(wasm|css|js)$/u.test(file))
  .sort();
if (
  !assets.some((file) => file.startsWith("worker-entry-")) ||
  !assets.includes("tree-sitter-r.wasm")
)
  throw new Error("Missing offline Worker or parser assets.");
const manifest = [];
for (const file of ["index.html", ...assets.map((file) => "assets/" + file)]) {
  const source = await readFile(path.join(dist, file));
  manifest.push({
    path: file,
    integrity: "sha256-" + createHash("sha256").update(source).digest("base64"),
  });
}
await writeFile(path.join(dist, "offline-assets.json"), JSON.stringify(manifest));
console.log("Prepared", manifest.length, "offline playground assets.");
