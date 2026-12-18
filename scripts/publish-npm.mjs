// Publish each public workspace package whose version is not yet on npm, using the npm CLI.
// npm 11.5.1 and later exchange the GitHub Actions OIDC token for a publish token (trusted
// publishing) and stop with an explicit error when the exchange fails.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { run } from "./lib/commands.mjs";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const dryRun = process.argv.includes("--dry-run");

const { stdout: versionText } = await run(npm, ["--version"], { capture: true });
const [major = 0, minor = 0, patch = 0] = versionText.trim().split(".").map(Number);
if (major < 11 || (major === 11 && (minor < 5 || (minor === 5 && patch < 1)))) {
  throw new Error(`Trusted publishing needs npm 11.5.1 or later; found ${versionText.trim()}.`);
}

const packages = [];
for (const name of (await readdir(path.join(root, "packages"))).sort()) {
  const directory = path.join(root, "packages", name);
  let manifest;
  try {
    manifest = JSON.parse(await readFile(path.join(directory, "package.json"), "utf8"));
  } catch {
    continue;
  }
  if (manifest.private === true) continue;
  if (
    Object.values(manifest.dependencies ?? {}).some((range) =>
      String(range).startsWith("workspace:"),
    )
  ) {
    throw new Error(
      `${manifest.name} has workspace dependencies that npm publish would not rewrite.`,
    );
  }
  packages.push({ directory, name: manifest.name, version: manifest.version });
}

for (const entry of packages) {
  const spec = `${entry.name}@${entry.version}`;
  const published = await run(npm, ["view", spec, "version"], { capture: true }).then(
    ({ stdout }) => stdout.trim() === entry.version,
    () => false,
  );
  if (published) {
    console.log(`Skipping ${spec}: already on npm.`);
    continue;
  }
  console.log(`${dryRun ? "Would publish" : "Publishing"} ${spec} with provenance.`);
  await run(
    npm,
    [
      "publish",
      "--access",
      "public",
      ...(dryRun ? ["--dry-run"] : ["--provenance", "--loglevel", "verbose"]),
    ],
    { cwd: entry.directory },
  );
}
