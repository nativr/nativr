import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test, type Page } from "@playwright/test";

// The showcase spec checks the assembled GitHub Pages site (`pnpm site:build`), served under
// /nativr/ as Pages serves a project site, so relative URLs are exercised exactly as deployed.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const site = path.join(root, "site");
const examples = JSON.parse(
  await readFile(path.join(root, "apps", "showcase", "src", "examples.json"), "utf8"),
) as readonly { readonly id: string; readonly category: string; readonly title: string }[];

const contentTypes: Readonly<Record<string, string>> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".map": "application/json",
  ".wasm": "application/wasm",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".xml": "application/rss+xml",
};

let server: Server | undefined;
let baseUrl = "";

test.skip(!existsSync(path.join(site, "index.html")), "Run pnpm site:build to assemble site/.");

test.beforeAll(async () => {
  server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (!url.pathname.startsWith("/nativr/")) {
      response.writeHead(404).end();
      return;
    }
    const relative = decodeURIComponent(url.pathname.slice("/nativr/".length));
    const file = path.join(
      site,
      relative.endsWith("/") || relative === "" ? `${relative}index.html` : relative,
    );
    if (!file.startsWith(site)) {
      response.writeHead(403).end();
      return;
    }
    readFile(file).then(
      (body) => {
        response.writeHead(200, {
          "content-type": contentTypes[path.extname(file)] ?? "application/octet-stream",
        });
        response.end(body);
      },
      () => response.writeHead(404).end(),
    );
  });
  await new Promise<void>((resolve) => server?.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/nativr/`;
});

test.afterAll(async () => {
  await new Promise<void>((resolve) =>
    server === undefined ? resolve() : server.close(() => resolve()),
  );
});

async function waitForReady(page: Page): Promise<void> {
  await expect(page.locator("#runtime-status")).toHaveAttribute("data-state", "ready", {
    timeout: 60_000,
  });
}

async function runAndRead(page: Page, run: () => Promise<void>): Promise<string> {
  await page.locator("#timing").evaluate((node) => {
    node.textContent = "";
  });
  await run();
  await expect(page.locator("#timing")).toContainText("ran in", { timeout: 60_000 });
  return (await page.locator("#console").textContent()) ?? "";
}

test("starts R and reports the compatibility ledger", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(baseUrl);
  await waitForReady(page);
  await expect(page.locator("#hero-version")).toHaveText(/^v\d+\.\d+\.\d+ on npm$/u);
  await expect(page.locator("#status [data-status='rVersion']")).toHaveText("4.6.1");
  await expect(page.locator(".category-tab")).toHaveCount(
    new Set(examples.map((example) => example.category)).size,
  );
  expect(errors).toEqual([]);
});

test("runs every curated example without an error", async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto(baseUrl);
  await waitForReady(page);
  for (const example of examples) {
    await page.locator(`.category-tab[data-category="${example.category}"]`).click();
    const output = await runAndRead(page, () =>
      page.locator(`.example-card[data-example="${example.id}"]`).click(),
    );
    if (example.category === "Graphics") {
      const plot = page.locator("#console img");
      await expect
        .poll(() => plot.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBeGreaterThan(0);
      const svg = decodeURIComponent((await plot.getAttribute("src"))!);
      for (const label of ["Square", "Double", "Value", "Step", "Growth over six steps", "10"])
        expect(svg).toContain(`>${label}</text>`);
    } else expect(output.length, example.id).toBeGreaterThan(0);
    await expect(page.locator("#console .line-error"), example.id).toHaveCount(0);
    await expect(page.locator("#example-title")).toHaveText(example.title);
  }
});

test("prints a regression summary exactly as GNU R does", async ({ page }) => {
  await page.goto(`${baseUrl}#example=linear-model`);
  await waitForReady(page);
  await expect(page.locator("#console")).toContainText(
    "(Intercept) 37.22727    1.59879  23.285  < 2e-16 ***",
  );
  await expect(page.locator("#console")).toContainText(
    "Signif. codes:  0 '***' 0.001 '**' 0.01 '*' 0.05 '.' 0.1 ' ' 1",
  );
});

test("shares edited code through the URL", async ({ page, context }) => {
  await page.goto(baseUrl);
  await waitForReady(page);
  const code = 'x <- c(a = 1, b = 2)\nrev(x) * 10\ncat("héllo", "\\n")';
  await page.locator("#source").fill(code);
  const output = await runAndRead(page, () => page.locator("#run").click());
  expect(output).toContain(" b  a \n20 10 \nhéllo");
  await page.locator("#share").click();
  await expect.poll(() => page.evaluate(() => location.hash)).toMatch(/^#code=/u);
  const shared = await context.newPage();
  await shared.goto(page.url());
  await expect(shared.locator("#source")).toHaveValue(code);
  await expect(shared.locator("#example-title")).toHaveText("Shared code");
});

test("serves the developer playground under /playground/", async ({ page }) => {
  await page.goto(`${baseUrl}playground/`);
  await expect(page.getByText("Runtime ready")).toBeVisible({ timeout: 60_000 });
});

test("publishes the blog with a full-text RSS feed", async ({ page, request }) => {
  const posts = JSON.parse(
    await readFile(path.join(root, "apps", "showcase", "blog", "posts.json"), "utf8"),
  ) as readonly { readonly slug: string; readonly title: string }[];
  await page.goto(baseUrl);
  await page.getByRole("link", { name: "Blog" }).first().click();
  await expect(page.locator(".posts li")).toHaveCount(posts.length);
  const missing: string[] = [];
  page.on("response", (response) => {
    if (response.status() >= 400) missing.push(response.url());
  });
  for (const post of posts) {
    await page.goto(`${baseUrl}blog/${post.slug}/`);
    await expect(page.locator("article h1")).toHaveText(post.title);
    for (const image of await page.locator("article img").all()) {
      expect(await image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(
        0,
      );
    }
  }
  expect(missing).toEqual([]);
  // Aggregators such as R-bloggers read the full post, so every item carries its whole body.
  const feed = await (await request.get(`${baseUrl}blog/feed.xml`)).text();
  expect(feed.match(/<item>/gu)).toHaveLength(posts.length);
  expect(feed.match(/<content:encoded><!\[CDATA\[/gu)).toHaveLength(posts.length);
  expect(feed).toContain("https://www.r-bloggers.com/");
  expect(feed).not.toMatch(/(?:href|src)="(?!https?:)/u);
});
