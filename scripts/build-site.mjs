// Assemble the public site in site/: the showcase at the root and the developer playground at
// /playground/. Run after `pnpm build`, which builds the runtime and the playground.
import { cp, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { runNode } from "./lib/commands.mjs";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const vite = path.join(root, "node_modules", "vite", "bin", "vite.js");
const playground = path.join(root, "apps", "playground");
const showcase = path.join(root, "apps", "showcase");
const site = path.join(root, "site");

const runtimeAssets = path.join(playground, "public", "assets");
const playgroundDist = path.join(playground, "dist");
for (const required of [runtimeAssets, playgroundDist]) {
  if (!(await exists(required)))
    throw new Error(`Missing ${path.relative(root, required)}. Run pnpm build first.`);
}

// The showcase loads the same runtime, so it ships the same parser, elementary-function and
// Worker support assets that the build copied beside the playground.
const showcaseAssets = path.join(showcase, "public", "assets");
await rm(showcaseAssets, { recursive: true, force: true });
await mkdir(path.dirname(showcaseAssets), { recursive: true });
await cp(runtimeAssets, showcaseAssets, { recursive: true });
await runNode(vite, ["build"], { cwd: showcase });

await rm(site, { recursive: true, force: true });
await cp(path.join(showcase, "dist"), site, { recursive: true });
await cp(playgroundDist, path.join(site, "playground"), { recursive: true });
// GitHub Pages must serve files whose names start with an underscore.
await writeFile(path.join(site, ".nojekyll"), "");
await runNode(path.join(root, "scripts", "build-blog.mjs"), [site], { cwd: root });

let files = 0;
for (const entry of await readdir(site, { recursive: true, withFileTypes: true })) {
  if (entry.isFile()) files += 1;
}
console.log(`Assembled ${files} files in ${path.relative(root, site)}/`);

async function exists(file) {
  try {
    await readdir(file);
    return true;
  } catch {
    return false;
  }
}
