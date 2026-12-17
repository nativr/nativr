import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { preview } from "vite";

const root = fileURLToPath(new URL("../../", import.meta.url));
const archives = process.env.NATIVR_PROJECT_ARCHIVES;
const cli = path.join(root, "packages/package-tools/dist/cli.js");
const execute = promisify(execFile);

async function createAnalysis(dir: string) {
  const file = path.join(dir, "analysis.nativr.json");
  if (archives) {
    await execute(process.execPath, [
      cli,
      "project",
      path.join(root, "examples/analysis"),
      "--file",
      "data/observations.csv",
      "--file",
      "R/helpers.R",
      "--package",
      path.join(archives, "numDeriv_2016.8-1.1.tar.gz"),
      "--package",
      path.join(archives, "abind_1.4-8.tar.gz"),
      "--output",
      file,
    ]);
  } else {
    // The default browser suite never needs a registry or third-party source.
    await writeFile(
      path.join(dir, "main.R"),
      'source("helper.R")\nx <- read.csv("values.csv")$x\nprint(x[keep(x)])\n',
    );
    await writeFile(path.join(dir, "helper.R"), "keep <- thresholds::at_most(10)\n");
    await writeFile(path.join(dir, "values.csv"), "x\n4\n10\n15\n");
    await execute(process.execPath, [
      cli,
      "project",
      dir,
      "--file",
      "helper.R",
      "--file",
      "values.csv",
      "--package",
      path.join(root, "examples/r-scripts/thresholds"),
      "--output",
      file,
    ]);
  }
  return {
    name: "analysis.nativr.json",
    mimeType: "application/json",
    buffer: await readFile(file),
  };
}

async function runAnalysis(page: Page) {
  await page.locator("#run").click();
  await expect(page.locator("#runtime-status")).toHaveText("Evaluation complete", {
    timeout: 30000,
  });
  await expect(page.locator("#console-output")).toHaveText(
    archives ? /\[1,\]\s+1\s+3\s+\[2,\]\s+3\s+27/ : /\[1\]\s+4\s+10/,
  );
}

test("project import, rollback, clean reset and offline reopening in a new page", async ({
  page,
  context,
}) => {
  const dir = await mkdtemp(path.join(tmpdir(), "nativr-e2e-"));
  // Stop a private origin to test a genuine outage. Browser offline emulation can
  // reject navigation before a service worker gets a chance to respond.
  const server = await preview({
    root: path.join(root, "apps/playground"),
    preview: { host: "127.0.0.1", port: 0 },
  });
  try {
    const address = server.httpServer.address();
    if (!address || typeof address === "string") throw new Error("Missing preview address");
    const bundle = await createAnalysis(dir);
    await page.goto(`http://127.0.0.1:${address.port}/`);
    await expect(page.locator("#runtime-status")).toHaveText("Runtime ready", { timeout: 30000 });
    await page.locator("#source").fill("draft <- 42");
    await page.locator("#project-file").setInputFiles(bundle);
    await expect(page.locator("#runtime-status")).toHaveText("Project ready", { timeout: 30000 });
    await expect(page.locator("#source")).not.toBeEditable();
    await expect(page.locator("#console-output")).toHaveText("No textual output.");
    await runAnalysis(page);
    await page.locator("#reset").click();
    await expect(page.locator("#runtime-status")).toHaveText("Session reset");
    await page.locator("#project-file").setInputFiles({ ...bundle, buffer: Buffer.from("{}") });
    await expect(page.locator("#runtime-status")).toHaveText("Project import failed");
    await runAnalysis(page);
    await page.locator("#close-project").click();
    await expect(page.locator("#source")).toHaveValue("draft <- 42");
    await page.locator("#save-offline").click();
    await expect(page.locator("#offline-status")).toContainText("App saved", { timeout: 30000 });
    const url = page.url();
    await page.close();
    await server.close();
    await expect(fetch(url)).rejects.toThrow();
    const fresh = await context.newPage();
    await fresh.goto(url);
    await expect(fresh.locator("#runtime-status")).toHaveText("Runtime ready", { timeout: 30000 });
    await expect(fresh.locator("#project-title")).toHaveText("Local R projects");
    await fresh.locator("#project-file").setInputFiles(bundle);
    await expect(fresh.locator("#runtime-status")).toHaveText("Project ready", { timeout: 30000 });
    await runAnalysis(fresh);
  } finally {
    if (server.httpServer.listening) await server.close();
    await rm(dir, { recursive: true, force: true });
  }
});
