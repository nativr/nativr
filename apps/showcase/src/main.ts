import { createR } from "@nativr/nativr";
import type { NativRSession, PublicRWarning } from "@nativr/nativr";

import examplesData from "./examples.json";
import "./styles.css";

interface Example {
  readonly id: string;
  readonly category: string;
  readonly title: string;
  readonly blurb: string;
  readonly code: string;
}

interface SiteStatus {
  readonly rVersion: string;
  readonly version: string;
  readonly profile: string;
  readonly cases: number;
  readonly oracleCases: number;
  readonly names: number;
  readonly referenceNames: number;
  readonly packages: number;
}

declare const __NATIVR_SITE_STATUS__: SiteStatus;

const examples: readonly Example[] = examplesData;
const categories = [...new Set(examples.map((example) => example.category))];

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (found === null) throw new Error(`Missing #${id}`);
  return found as T;
}

const source = element<HTMLTextAreaElement>("source");
const runButton = element<HTMLButtonElement>("run");
const resetButton = element<HTMLButtonElement>("reset");
const copyButton = element<HTMLButtonElement>("copy");
const shareButton = element<HTMLButtonElement>("share");
const consoleView = element<HTMLPreElement>("console");
const timing = element<HTMLSpanElement>("timing");
const status = element<HTMLParagraphElement>("runtime-status");
const title = element<HTMLHeadingElement>("example-title");
const blurb = element<HTMLParagraphElement>("example-blurb");
const tabs = element<HTMLDivElement>("category-tabs");
const list = element<HTMLUListElement>("example-list");

let runtime: NativRSession | undefined;
let starting: Promise<NativRSession> | undefined;
let busy = false;
let activeExample: Example | undefined;
let activeCategory = categories[0] ?? "";

renderStatusFigures(__NATIVR_SITE_STATUS__);
renderCdnSnippet(__NATIVR_SITE_STATUS__.version);
renderTabs();
loadFromLocation();
void startRuntime();

function setStatus(state: "loading" | "ready" | "busy" | "error", text: string): void {
  status.dataset.state = state;
  const label = status.querySelector(".label");
  if (label !== null) label.textContent = text;
}

function setControls(enabled: boolean): void {
  runButton.disabled = !enabled;
  resetButton.disabled = !enabled;
}

async function startRuntime(): Promise<NativRSession> {
  if (starting !== undefined) return starting;
  setControls(false);
  setStatus("loading", "Starting R…");
  const began = performance.now();
  starting = createR({ runtimeProfile: "large-browser" }).then(
    (session) => {
      runtime = session;
      setControls(true);
      setStatus("ready", `R is ready (${formatSeconds(performance.now() - began)})`);
      return session;
    },
    (error: unknown) => {
      starting = undefined;
      setStatus("error", "R could not start");
      writeConsole([{ kind: "error", text: describe(error) }]);
      throw error;
    },
  );
  return starting;
}

function renderTabs(): void {
  tabs.replaceChildren(
    ...categories.map((category) => {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.className = "category-tab";
      tab.role = "tab";
      tab.textContent = category;
      tab.dataset.category = category;
      tab.addEventListener("click", () => {
        activeCategory = category;
        renderTabs();
        const first = examples.find((example) => example.category === category);
        if (first !== undefined) selectExample(first, { run: false });
      });
      tab.setAttribute("aria-selected", String(category === activeCategory));
      return tab;
    }),
  );
  renderList();
}

function renderList(): void {
  list.replaceChildren(
    ...examples
      .filter((example) => example.category === activeCategory)
      .map((example) => {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "example-card";
        button.dataset.example = example.id;
        button.setAttribute("aria-pressed", String(example.id === activeExample?.id));
        const name = document.createElement("strong");
        name.textContent = example.title;
        const detail = document.createElement("span");
        detail.textContent = example.blurb;
        button.append(name, detail);
        button.addEventListener("click", () => selectExample(example, { run: true }));
        item.append(button);
        return item;
      }),
  );
}

function selectExample(example: Example, options: { readonly run: boolean }): void {
  activeExample = example;
  activeCategory = example.category;
  title.textContent = example.title;
  blurb.textContent = example.blurb;
  source.value = example.code;
  for (const tab of tabs.querySelectorAll<HTMLButtonElement>(".category-tab")) {
    tab.setAttribute("aria-selected", String(tab.dataset.category === activeCategory));
  }
  renderList();
  history.replaceState(null, "", `#example=${encodeURIComponent(example.id)}`);
  if (options.run) void run();
}

function showCustomCode(code: string): void {
  activeExample = undefined;
  title.textContent = "Shared code";
  blurb.textContent = "Code from a shared link. Review it, then press Run.";
  source.value = code;
  renderList();
}

function loadFromLocation(): void {
  const hash = new URLSearchParams(location.hash.slice(1));
  const code = hash.get("code");
  if (code !== null) {
    const decoded = decodeCode(code);
    if (decoded !== undefined) {
      showCustomCode(decoded);
      return;
    }
  }
  const requested = examples.find((example) => example.id === hash.get("example"));
  const initial = requested ?? examples[0];
  if (initial !== undefined) selectExample(initial, { run: requested !== undefined });
}

type ConsoleLine = {
  readonly kind: "out" | "message" | "warning" | "error";
  readonly text: string;
};

function writeConsole(lines: readonly ConsoleLine[]): void {
  consoleView.replaceChildren(
    ...lines.map((line) => {
      const span = document.createElement("span");
      span.className = `line-${line.kind}`;
      span.textContent = line.text;
      return span;
    }),
  );
  if (lines.length === 0) {
    const empty = document.createElement("span");
    empty.className = "line-empty";
    empty.textContent = "(no output)";
    consoleView.append(empty);
  }
}

async function run(): Promise<void> {
  if (busy) return;
  const session = runtime ?? (await startRuntime().catch(() => undefined));
  if (session === undefined) return;
  busy = true;
  setControls(false);
  setStatus("busy", "Running…");
  timing.textContent = "";
  const began = performance.now();
  try {
    const lines: ConsoleLine[] = [];
    const result = await session.evalDetailed(source.value, { printVisibleTopLevel: true });
    for (const event of result.output) {
      lines.push({ kind: event.stream === "stdout" ? "out" : "message", text: event.text });
    }
    for (const warning of result.warnings) lines.push(warningLine(warning));
    for (const error of result.topLevelErrors) {
      lines.push({ kind: "error", text: `Error: ${error.message}\n` });
    }
    writeConsole(lines);
    if (activeExample?.category === "Graphics" && result.topLevelErrors.length === 0) {
      const svg = await session.eval('paste(readLines(plot_file), collapse = "")');
      if (typeof svg === "string") {
        const plot = document.createElement("img");
        plot.alt = activeExample.title;
        plot.style.width = "100%";
        plot.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
        consoleView.replaceChildren(
          plot,
          ...(lines.length ? Array.from(consoleView.childNodes) : []),
        );
      }
    }
    timing.textContent = `ran in ${formatSeconds(performance.now() - began)}`;
    setStatus("ready", "R is ready");
  } catch (error) {
    writeConsole([{ kind: "error", text: describe(error) }]);
    setStatus("ready", "R is ready");
  } finally {
    busy = false;
    setControls(true);
  }
}

function warningLine(warning: PublicRWarning): ConsoleLine {
  return { kind: "warning", text: `Warning message:\n${warning.message}\n` };
}

async function resetSession(): Promise<void> {
  if (busy) return;
  const previous = runtime;
  runtime = undefined;
  starting = undefined;
  writeConsole([]);
  timing.textContent = "";
  await previous?.dispose().catch(() => undefined);
  await startRuntime().catch(() => undefined);
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function formatSeconds(milliseconds: number): string {
  return milliseconds < 1000
    ? `${Math.round(milliseconds)} ms`
    : `${(milliseconds / 1000).toFixed(1)} s`;
}

function encodeCode(code: string): string {
  const bytes = new TextEncoder().encode(code);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

function decodeCode(encoded: string): string | undefined {
  try {
    const binary = atob(encoded.replaceAll("-", "+").replaceAll("_", "/"));
    return new TextDecoder("utf-8", { fatal: true }).decode(
      Uint8Array.from(binary, (character) => character.charCodeAt(0)),
    );
  } catch {
    return undefined;
  }
}

async function copyText(text: string, button: HTMLButtonElement): Promise<void> {
  const label = button.textContent;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = "Copied";
  } catch {
    button.textContent = "Copy failed";
  }
  setTimeout(() => {
    button.textContent = label;
  }, 1600);
}

function shareLink(): string {
  const url = new URL(location.href);
  url.hash =
    activeExample !== undefined && source.value === activeExample.code
      ? `example=${encodeURIComponent(activeExample.id)}`
      : `code=${encodeCode(source.value)}`;
  return url.href;
}

function renderStatusFigures(figures: SiteStatus): void {
  const format = new Intl.NumberFormat("en-US");
  for (const node of document.querySelectorAll<HTMLElement>("[data-status]")) {
    const key = node.dataset.status as keyof SiteStatus;
    const value = figures[key];
    node.textContent = typeof value === "number" ? format.format(value) : value;
  }
  element("hero-version").textContent = `v${figures.version} on npm`;
}

function renderCdnSnippet(version: string): void {
  const base = `https://cdn.jsdelivr.net/npm/@nativr/nativr@${version}/dist`;
  const code = element("cdn-snippet").querySelector("code");
  if (code === null) return;
  code.textContent = `<pre id="out"></pre>
<script type="module">
  import { createR } from "${base}/index.js";

  // Cross-origin pages run R inline and point at the CDN's parser files.
  const r = await createR({
    execution: "inline",
    assets: {
      treeSitterRuntimeWasm: "${base}/web-tree-sitter.wasm",
      rGrammarWasm: "${base}/tree-sitter-r.wasm",
    },
  });
  const result = await r.evalDetailed("cor.test(mtcars$mpg, mtcars$wt)", {
    printVisibleTopLevel: true,
  });
  document.querySelector("#out").textContent =
    result.output.map((event) => event.text).join("");
</script>`;
}

runButton.addEventListener("click", () => void run());
resetButton.addEventListener("click", () => void resetSession());
copyButton.addEventListener("click", () => void copyText(source.value, copyButton));
shareButton.addEventListener("click", () => {
  history.replaceState(null, "", new URL(shareLink()).hash);
  void copyText(shareLink(), shareButton);
});
for (const button of document.querySelectorAll<HTMLButtonElement>("[data-copy]")) {
  button.addEventListener("click", () => {
    const target = document.getElementById(button.dataset.copy ?? "");
    if (target !== null) void copyText(target.textContent ?? "", button);
  });
}
source.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    void run();
    return;
  }
});
source.addEventListener("input", () => {
  if (activeExample !== undefined && source.value !== activeExample.code) {
    title.textContent = `${activeExample.title} (edited)`;
  }
});
window.addEventListener("hashchange", loadFromLocation);
