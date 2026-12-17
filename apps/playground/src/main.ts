import { MAX_PROJECT_BYTES, openProject, createR, isComplex, isNA, isRaw } from "@nativr/nativr";
import type {
  NativRProject,
  NativRSession,
  PublicBrowseEvent,
  PublicDataViewEvent,
  PublicGraphicsEvent,
  PublicNativeCallRequest,
  PublicNativeCallResult,
  PublicOutputEvent,
  PublicReadlineRequest,
  PublicRWarning,
  PublicSocketRequest,
  PublicSystemCommandRequest,
  PublicSystemCommandResult,
  PublicUrlRequest,
} from "@nativr/nativr";

import { playgroundPackage } from "./package-example.js";
import { setupOffline } from "./offline.js";
import "./styles.css";

interface Example {
  readonly id: string;
  readonly label: string;
  readonly code: string;
  readonly setup?: (runtime: NativRSession) => Promise<void>;
}

const examples: readonly Example[] = [
  { id: "arithmetic", label: "Scalar arithmetic", code: "1 + 1" },
  {
    id: "mean",
    label: "Vector mean",
    code: "x <- c(1, 2, 3, 4, 5)\nmean(x)",
  },
  {
    id: "missing",
    label: "Missing values",
    code: "x <- c(1, NA, 3)\nmean(x, na.rm = TRUE)",
  },
  {
    id: "recycling",
    label: "Recycling warning",
    code: "c(1, 2, 3) + c(10, 20)",
  },
  {
    id: "closure",
    label: "Function + closure",
    code: "f <- function(x) x ^ 2\nf(4)",
  },
  {
    id: "assignment",
    label: "JavaScript assignment",
    code: "mean(x)",
    setup: async (runtime) => {
      await runtime.assign("x", new Float64Array([1, 2, 3, 4]));
    },
  },
  {
    id: "native-call",
    label: "Typed native adapter",
    code: '.Call("nativr_sum", c(1, 2, 3, 4), PACKAGE = "nativr.demo")',
  },
  {
    id: "package",
    label: "Pure-R package bundle",
    code: `library(nativrdemo)
resource <- system.file("extdata", "demo.json", package = "nativrdemo")
stopifnot(resource == "nativr://package/nativrdemo/extdata/demo.json")
stopifnot(readLines(resource) == '{"demo":true}')
stopifnot(resource_size() == 14)
stopifnot(identical(event_colours(), c("#D33F6A4D", "#E2E2E24D", "#4A6FE34D")))
stopifnot(identical(classic_palettes(1), c("#FF0000", "#F2F2F2", "#4C00FF", "#80FFFF")))
stopifnot(is.null(usage_rectangles()))
stopifnot(identical(remove_files(), c(TRUE, TRUE, TRUE, TRUE, FALSE, FALSE)))
stopifnot(identical(copy_resource(), c("TRUE", '{"demo":true}', "TRUE")))
stopifnot(identical(fixed_text(), c('{"demo":true}\n', "bookmarked")))
stopifnot(identical(custom_axis(), c(1, 2, 3)))
stopifnot(sourced_value() == 42L)
stopifnot(all(round(filtered_flow(1:6), 6) == c(1, 2.8, 5.24, 8.192, 11.5536, 15.24288)))
stopifnot(dynamic_summary(structure(1:3, class = "demo")) == "worker-dynamic:6")
stopifnot(identical(package_files(), c("nativrdemo", "DESCRIPTION", "NAMESPACE", "R", "doc", "extdata")))
stopifnot(native_encoding())
stopifnot(shell_quote("package path") == "'package path'")
twice_mean(c(1, 2, 6))`,
  },
  {
    id: "filter",
    label: "Recursive time-series filter",
    code: "nativrdemo::filtered_flow(1:6)",
  },
  {
    id: "package-copy",
    label: "Pure-R package file copy",
    code: "nativrdemo::copy_resource()",
  },
  {
    id: "package-description",
    label: "Package DESCRIPTION",
    code: "nativrdemo::package_summary()",
  },
  {
    id: "package-discovery",
    label: "Pure-R package discovery",
    code: "nativrdemo::package_files()",
  },
  {
    id: "package-encoding",
    label: "Pure-R UTF-8 detection",
    code: "nativrdemo::native_encoding()",
  },
  {
    id: "package-shell-quote",
    label: "Pure-R shell quoting",
    code: 'nativrdemo::shell_quote(c("package path", "plain"))',
  },
  {
    id: "package-archive",
    label: "Pure-R package ZIP member",
    code: 'nativrdemo::archive_lines("notes.txt")',
  },
  {
    id: "standard-output",
    label: "Standard output connection",
    code: "nativrdemo::standard_output()",
  },
  {
    id: "package-sink",
    label: "Pure-R package output sink",
    code: "nativrdemo::sink_lines()",
  },
  {
    id: "package-write",
    label: "Pure-R package write()",
    code: "nativrdemo::write_sass_variable()",
  },
  {
    id: "package-repository",
    label: "Pure-R package repository index",
    code: 'nativrdemo::repository_versions("https://packages.nativr.invalid")',
  },
  {
    id: "system-host",
    label: "Explicit host command",
    code: "system('nativr-echo', intern = TRUE, input = c('worker', 'bridge'))",
  },
  {
    id: "system2-host",
    label: "Structured system2 command",
    code: "system2('nativr-tool', c('--path', shQuote('worker path')), stdout = TRUE, env = 'MODE=demo')",
  },
  {
    id: "aspell-package",
    label: "Pure-R package spell check",
    code: "checked <- nativrdemo::spell_lines()\nc(checked$Original, checked$Line, checked$Column, checked$Suggestions[[1]])",
  },
  {
    id: "abline-package",
    label: "Pure-R package reference lines",
    code: "nativrdemo::reference_lines()",
  },
  {
    id: "curve-package",
    label: "Pure-R package function curve",
    code: "nativrdemo::plot_curve()",
  },
  {
    id: "package-vignettes",
    label: "Pure-R package vignette catalog",
    code: "nativrdemo::browse_guides()",
  },
  {
    id: "package-help",
    label: "Pure-R package help page",
    code: "nativrdemo::browse_help()",
  },
  {
    id: "pipe-package",
    label: "Pure-R package pipe",
    code: "nativrdemo::pipe_lines('nativr-lines')",
  },
  {
    id: "socket-package",
    label: "Pure-R package socket",
    code: 'nativrdemo::socket_exchange("echo.nativr.invalid", 8080L)',
  },
  {
    id: "readline-host",
    label: "Browser readline input",
    code: 'name <- nativrdemo::ask_user("Your name: ")\npaste0("Hello, ", name)',
  },
  {
    id: "url-host",
    label: "URL connection",
    code: 'nativrdemo::remote_lines("https://data.nativr.invalid/lines")',
  },
  {
    id: "download-host",
    label: "Pure-R package download",
    code: 'nativrdemo::download_resource("https://data.nativr.invalid/lines")',
  },
  {
    id: "plot",
    label: "Numeric R plot",
    code: "plot(1:5, c(1, 4, 2, 5, 3), type = 'b', col = 'blue', pch = 21, bg = 'white', main = 'NativR plot')",
  },
  {
    id: "output",
    label: "Print + cat output",
    code: 'print(c(alpha = 1, beta = 2))\ncat("mean =", mean(c(1, 2, 3)), "\\n")',
  },
  {
    id: "raster",
    label: "Browser raster graphic",
    code: "plot.new()\nplot.window(c(0, 2), c(0, 2), asp = 1)\nrasterImage(matrix(c(0, 1, 1, 0), 2, 2), 0, 0, 2, 2, interpolate = FALSE)",
  },
  {
    id: "view",
    label: "Browser data viewer",
    code: "measurements <- data.frame(sample = c('A', 'B', 'C'), value = c(1.2, NA, 3.4))\nView(measurements, 'Measurements')",
  },
  {
    id: "browse",
    label: "Browser HTML request",
    code: "page <- tempfile(fileext = '.html')\nwriteLines('<h1>Hello from R</h1><p>This file stayed in browser memory.</p>', page)\nbrowseURL(page)",
  },
];

const source = element<HTMLTextAreaElement>("source");
const runButton = element<HTMLButtonElement>("run");
const resetButton = element<HTMLButtonElement>("reset");
const interruptButton = element<HTMLButtonElement>("interrupt");
const result = element<HTMLElement>("result");
const consoleOutput = element<HTMLElement>("console-output");
const elapsed = element<HTMLElement>("elapsed");
const warnings = element<HTMLElement>("warnings");
const errors = element<HTMLElement>("errors");
const warningCount = element<HTMLElement>("warning-count");
const errorCount = element<HTMLElement>("error-count");
const status = element<HTMLElement>("runtime-status");
const statusDot = element<HTMLElement>("status-dot");
const exampleList = element<HTMLElement>("example-list");
const graphics = element<HTMLCanvasElement>("graphics");
const graphicsEmpty = element<HTMLElement>("graphics-empty");
const graphicsCount = element<HTMLElement>("graphics-count");
const graphicsContext = graphics.getContext("2d");
const dataViews = element<HTMLElement>("data-views");
const dataViewCount = element<HTMLElement>("data-view-count");
const browseRequests = element<HTMLElement>("browse-requests");
const browseCount = element<HTMLElement>("browse-count");

const projectFile = element<HTMLInputElement>("project-file");
const openButton = element<HTMLButtonElement>("open-project");
const closeButton = element<HTMLButtonElement>("close-project");
const projectTitle = element<HTMLElement>("project-title");
const projectInfo = element<HTMLElement>("project-info");
const inputHeading = element<HTMLElement>("editor-title");
const defaultInfo = projectInfo.textContent;
let project: NativRProject | undefined;
let draft = "";
let interrupting = false;
let runtime: NativRSession | undefined;
let selected = examples[1] ?? examples[0];
let browseObjectUrls: string[] = [];
let graphicsWindow: {
  readonly xlim: readonly [number, number];
  readonly ylim: readonly [number, number];
  readonly viewport?: readonly [number, number, number, number];
} = { xlim: [0, 1], ylim: [0, 1] };

function graphicsViewport(): readonly [number, number, number, number] {
  return graphicsWindow.viewport ?? [0, 1, 0, 1];
}

function graphicsXScale(): number {
  const viewport = graphicsViewport();
  return (
    (graphics.width * (viewport[1] - viewport[0])) /
    (graphicsWindow.xlim[1] - graphicsWindow.xlim[0])
  );
}

function graphicsYScale(): number {
  const viewport = graphicsViewport();
  return (
    (graphics.height * (viewport[3] - viewport[2])) /
    (graphicsWindow.ylim[1] - graphicsWindow.ylim[0])
  );
}

function graphicsPixelX(value: number): number {
  const viewport = graphicsViewport();
  return viewport[0] * graphics.width + (value - graphicsWindow.xlim[0]) * graphicsXScale();
}

function graphicsPixelY(value: number): number {
  const viewport = graphicsViewport();
  return graphics.height * (1 - viewport[2]) - (value - graphicsWindow.ylim[0]) * graphicsYScale();
}

renderExamples();
selectExample(selected);
void initialize();
setupOffline(element<HTMLButtonElement>("save-offline"), element<HTMLElement>("offline-status"));
openButton.addEventListener("click", () => projectFile.click());
projectFile.addEventListener("change", () => {
  const file = projectFile.files?.[0];
  projectFile.value = "";
  if (file) void replaceProject(file);
});
closeButton.addEventListener("click", () => void replaceProject());

runButton.addEventListener("click", () => void run());
resetButton.addEventListener("click", () => void reset());
interruptButton.addEventListener("click", () => void interrupt());
source.addEventListener("keydown", (event) => {
  if (!runButton.disabled && (event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    void run();
  }
});

async function initialize(): Promise<void> {
  setStatus("loading", "Loading parser + Worker…");
  try {
    runtime = await createR({
      packages: [playgroundPackage],
      environmentVariables: { NATIVR_PLAYGROUND: "worker" },
      executablePaths: {
        "nativr-echo": "nativr://host/bin/nativr-echo",
        aspell: "nativr://host/bin/aspell",
      },
      nativeModules: [
        {
          name: "nativr.demo",
          path: "wasm://playground/nativr-demo.wasm",
          dynamicLookup: false,
          forceSymbols: false,
          routines: [{ name: "nativr_sum", numParameters: 1 }],
        },
      ],
      nativeCall: playgroundNativeCall,
      systemCommand: playgroundSystemCommand,
      readline: playgroundReadline,
      url: playgroundUrl,
      socket: playgroundSocket,
    });
    enableControls(true);
    setStatus("ready", "Runtime ready");
  } catch (error) {
    setStatus("error", "Initialization failed");
    renderError(error);
  }
}

function playgroundReadline(request: PublicReadlineRequest): string {
  return window.prompt(request.prompt) ?? "";
}

function playgroundUrl(request: PublicUrlRequest): { readonly body: Uint8Array } {
  if (request.url === "https://packages.nativr.invalid/src/contrib/PACKAGES") {
    return {
      body: new TextEncoder().encode(
        "Package: alpha\nVersion: 1.2.3\nDepends: R (>= 4.0)\nLicense: MIT\nNeedsCompilation: no\n",
      ),
    };
  }
  if (request.url !== "https://data.nativr.invalid/lines") {
    throw new Error(`Playground URL is not allow-listed: ${request.url}`);
  }
  return { body: new TextEncoder().encode("worker-url\npackage-connection\n") };
}

function playgroundSocket(request: PublicSocketRequest): {
  readonly body?: Uint8Array;
  readonly incomplete?: boolean;
} {
  if (request.operation === "open") {
    if (request.host !== "echo.nativr.invalid" || request.port !== 8080) {
      throw new Error(`Playground socket is not allow-listed: ${request.host}:${request.port}`);
    }
    return {};
  }
  if (request.operation === "read") {
    return {
      body: new TextEncoder().encode("socket-worker\npackage-socket\n"),
      incomplete: false,
    };
  }
  return {};
}

function playgroundSystemCommand(request: PublicSystemCommandRequest): PublicSystemCommandResult {
  if (request.operation === "pipe" && request.command === "nativr-lines") {
    return { status: 0, stdout: "pipe-worker\npackage-pipe\n" };
  }
  if (request.operation === "system2" && request.command === "nativr-tool") {
    if (
      request.args.join(" ") !== "--path 'worker path'" ||
      request.environment[0] !== "MODE=demo"
    ) {
      return { status: 2, errorMessage: "unexpected structured arguments" };
    }
    return { status: 0, stdout: "system2-worker\nstructured-command\n" };
  }
  if (request.operation === "system2" && request.command === "nativr://host/bin/aspell") {
    if (
      request.args.join(" ") !== "-a -H" ||
      request.input?.join("\n") !== "^browser compatiblity\n^native runtime"
    ) {
      return { status: 2, errorMessage: "unexpected Ispell pipe request" };
    }
    return {
      status: 0,
      stdout: "@(#) NativR playground Ispell adapter\n& compatiblity 1 9: compatibility\n\n*\n\n",
    };
  }
  if (request.operation !== "system" || request.command !== "nativr-echo") {
    return {
      status: 127,
      errorMessage: `Playground command is not allow-listed: ${request.command}`,
      failedToStart: true,
    };
  }
  return { status: 0, stdout: `${(request.input ?? ["nativr-host"]).join("\n")}\n` };
}

function playgroundNativeCall(request: PublicNativeCallRequest): PublicNativeCallResult {
  if (request.module !== "nativr.demo" || request.routine !== "nativr_sum") {
    throw new Error(
      `Playground native routine is not allow-listed: ${request.module}::${request.routine}`,
    );
  }
  const input = request.arguments[0];
  if (input?.type !== "double") throw new Error("nativr_sum expects one double vector");
  return {
    value: {
      version: 1,
      type: "double",
      values: new Float64Array([input.values.reduce((sum, value) => sum + value, 0)]),
    },
  };
}

async function replaceProject(file?: File): Promise<void> {
  if (openButton.disabled) return;
  enableControls(false);
  setStatus("loading", file ? "Verifying project…" : "Closing project…");
  try {
    if (file && file.size > MAX_PROJECT_BYTES) throw new Error("Project exceeds 16 MiB.");
    // Prepare the entire replacement before releasing the last usable project.
    const next = file ? await openProject(new Uint8Array(await file.arrayBuffer())) : undefined;
    const previous = project;
    if (!previous) draft = source.value;
    project = next;
    source.readOnly = !!next;
    source.value = next?.source ?? draft;
    closeButton.hidden = !next;
    inputHeading.textContent = next ? "Entry script · read only" : "R input";
    projectTitle.textContent = next?.entry ?? "Local R projects";
    projectInfo.textContent = next
      ? [next.files.length + " files", ...next.packages].join(" · ")
      : defaultInfo;
    clearMessages();
    resetGraphics();
    resetDataViews();
    resetBrowseRequests();
    elapsed.textContent = "—";
    result.textContent = next ? "Ready. Run starts a clean project session." : "Project closed.";
    setStatus("ready", next ? "Project ready" : "Runtime ready");
    await previous?.dispose();
  } catch (error) {
    setStatus("error", "Project import failed");
    renderError(error);
  } finally {
    enableControls(true);
  }
}

async function run(): Promise<void> {
  if (runtime === undefined || runButton.disabled) return;
  clearMessages();
  resetDataViews();
  resetBrowseRequests();
  setBusy(true);
  result.textContent = "Evaluating…";
  elapsed.textContent = "—";
  try {
    if (!project && selected?.setup !== undefined) await selected.setup(runtime);
    const evaluation = project ? await project.run() : await runtime.evalDetailed(source.value);
    result.textContent = project ? "Project complete." : formatValue(evaluation.value);
    renderOutput(evaluation.output);
    renderGraphics(evaluation.graphics);
    renderDataViews(evaluation.dataViews);
    renderBrowseRequests(evaluation.browseRequests);
    elapsed.textContent = `${evaluation.elapsedMs.toFixed(1)} ms`;
    renderWarnings(evaluation.warnings);
    setStatus("ready", "Evaluation complete");
  } catch (error) {
    if (interrupting) return;
    result.textContent = "Evaluation failed.";
    renderError(error);
    setStatus("error", "Evaluation failed");
  } finally {
    if (!interrupting) setBusy(false);
  }
}

async function reset(): Promise<void> {
  if (runtime === undefined) return;
  try {
    enableControls(false);
    await (project ?? runtime).reset();
    result.textContent = project
      ? "Project reset. Original files restored."
      : "Session reset. User bindings were cleared.";
    consoleOutput.textContent = "No textual output.";
    elapsed.textContent = "—";
    clearMessages();
    resetGraphics();
    resetDataViews();
    resetBrowseRequests();
    setStatus("ready", "Session reset");
  } catch (error) {
    renderError(error);
  } finally {
    enableControls(true);
  }
}

async function interrupt(): Promise<void> {
  if (runtime === undefined) return;
  try {
    interrupting = true;
    interruptButton.disabled = true;
    await (project ?? runtime).interrupt();
    result.textContent = "Evaluation interrupted. Worker state was reset.";
    resetGraphics();
    resetDataViews();
    resetBrowseRequests();
    setStatus("ready", "Worker restarted");
  } catch (error) {
    renderError(error);
  } finally {
    interrupting = false;
    setBusy(false);
  }
}

function renderExamples(): void {
  for (const example of examples) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.example = example.id;
    button.textContent = example.label;
    button.addEventListener("click", () => selectExample(example));
    exampleList.append(button);
  }
}

function selectExample(example: Example | undefined): void {
  if (example === undefined) return;
  selected = example;
  source.value = example.code;
  for (const button of exampleList.querySelectorAll("button")) {
    const active = button.getAttribute("data-example") === example.id;
    button.setAttribute("aria-pressed", String(active));
  }
  source.focus();
}

function renderWarnings(items: readonly PublicRWarning[]): void {
  warnings.replaceChildren();
  warningCount.textContent = String(items.length);
  if (items.length === 0) {
    warnings.append(emptyMessage("No warnings."));
    return;
  }
  for (const warning of items) {
    const item = document.createElement("p");
    item.className = "message warning";
    item.textContent = `${warning.code} · ${warning.message}`;
    warnings.append(item);
  }
}

function renderOutput(items: readonly PublicOutputEvent[]): void {
  consoleOutput.textContent =
    items.length === 0 ? "No textual output." : items.map((item) => item.text).join("");
}

function renderGraphics(events: readonly PublicGraphicsEvent[]): void {
  graphicsCount.textContent = String(events.length);
  if (events.length === 0 || graphicsContext === null) return;
  graphicsEmpty.hidden = true;
  for (const event of events) {
    if (event.kind === "new-page") {
      graphicsContext.save();
      graphicsContext.setTransform(1, 0, 0, 1, 0, 0);
      graphicsContext.clearRect(0, 0, graphics.width, graphics.height);
      graphicsContext.fillStyle = "white";
      graphicsContext.fillRect(0, 0, graphics.width, graphics.height);
      graphicsContext.restore();
      graphicsWindow = { xlim: [0, 1], ylim: [0, 1] };
      continue;
    }
    if (event.kind === "window") {
      graphicsWindow = event;
      continue;
    }
    if (event.kind === "raster") drawRaster(event);
    else if (event.kind === "segments") drawSegments(event);
    else if (event.kind === "points") drawPoints(event);
    else if (event.kind === "text") drawText(event);
    else if (event.kind === "polygon") drawPolygons(event);
    else if (event.kind === "box") drawBox(event);
    else if (event.kind === "boxplot") drawBoxplot(event);
    else drawLegend(event);
  }
}

function renderDataViews(events: readonly PublicDataViewEvent[]): void {
  dataViews.replaceChildren();
  dataViewCount.textContent = String(events.length);
  if (events.length === 0) {
    dataViews.append(emptyMessage("No data-view events."));
    return;
  }
  for (const event of events) {
    const section = document.createElement("section");
    section.className = "data-view";
    const title = document.createElement("h3");
    title.textContent = event.title;
    const scroller = document.createElement("div");
    scroller.className = "data-view-scroll";
    const table = document.createElement("table");
    const head = document.createElement("thead");
    const headerRow = document.createElement("tr");
    if (event.rowNames !== undefined) {
      const rowNameHeader = document.createElement("th");
      rowNameHeader.scope = "col";
      rowNameHeader.textContent = "row.names";
      headerRow.append(rowNameHeader);
    }
    for (const column of event.columns) {
      const cell = document.createElement("th");
      cell.scope = "col";
      cell.textContent = column.name;
      headerRow.append(cell);
    }
    head.append(headerRow);
    table.append(head);
    const body = document.createElement("tbody");
    const rowCount = event.columns[0]?.values.length ?? event.rowNames?.length ?? 0;
    for (let row = 0; row < rowCount; row += 1) {
      const tableRow = document.createElement("tr");
      if (event.rowNames !== undefined) {
        const rowName = document.createElement("th");
        rowName.scope = "row";
        rowName.textContent = event.rowNames[row] ?? String(row + 1);
        tableRow.append(rowName);
      }
      for (const column of event.columns) {
        const cell = document.createElement("td");
        cell.textContent = column.values[row] ?? "";
        tableRow.append(cell);
      }
      body.append(tableRow);
    }
    table.append(body);
    scroller.append(table);
    section.append(title, scroller);
    dataViews.append(section);
  }
}

function renderBrowseRequests(events: readonly PublicBrowseEvent[]): void {
  resetBrowseRequests();
  browseCount.textContent = String(events.length);
  if (events.length === 0) return;
  browseRequests.replaceChildren();
  for (const event of events) {
    const row = document.createElement("div");
    row.className = "browse-request";
    const label = document.createElement("code");
    label.textContent = event.url;
    if (event.kind === "file") {
      const target = browseFileTarget(event);
      const preview = document.createElement("button");
      preview.type = "button";
      preview.className = "browse-preview-button";
      preview.textContent = "Preview";
      preview.addEventListener("click", () => {
        if (row.querySelector("iframe") !== null) return;
        const frame = document.createElement("iframe");
        frame.className = "browse-preview";
        frame.title = `Sandboxed preview: ${event.url}`;
        frame.setAttribute("sandbox", "");
        frame.src = target;
        row.append(frame);
      });
      row.append(label, preview);
    } else {
      const target = externalBrowseTarget(event.url);
      if (target === undefined) {
        const blocked = document.createElement("span");
        blocked.textContent = "Host review required";
        row.append(label, blocked);
      } else {
        const link = document.createElement("a");
        link.href = target;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Open";
        row.append(label, link);
      }
    }
    browseRequests.append(row);
  }
}

function browseFileTarget(event: Extract<PublicBrowseEvent, { readonly kind: "file" }>): string {
  const objectUrl = URL.createObjectURL(
    new Blob([Uint8Array.from(event.bytes)], { type: event.mimeType }),
  );
  browseObjectUrls.push(objectUrl);
  return objectUrl;
}

function externalBrowseTarget(url: string): string | undefined {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}

function drawRaster(event: Extract<PublicGraphicsEvent, { readonly kind: "raster" }>): void {
  if (graphicsContext === null) return;
  const bitmap = document.createElement("canvas");
  bitmap.width = event.width;
  bitmap.height = event.height;
  const bitmapContext = bitmap.getContext("2d");
  if (bitmapContext === null) return;
  const pixels = new ImageData(
    new Uint8ClampedArray(event.rgba.buffer, event.rgba.byteOffset, event.rgba.byteLength).slice(),
    event.width,
    event.height,
  );
  bitmapContext.putImageData(pixels, 0, 0);

  const xScale = graphicsXScale();
  const yScale = graphicsYScale();
  const anchorX = graphicsPixelX(event.xleft);
  const anchorY = graphicsPixelY(event.ybottom);
  const width = event.xright - event.xleft;
  const height = event.ytop - event.ybottom;
  const radians = (event.angle * Math.PI) / 180;
  const ux = xScale * Math.cos(radians) * width;
  const uy = -yScale * Math.sin(radians) * width;
  const vx = -xScale * Math.sin(radians) * height;
  const vy = -yScale * Math.cos(radians) * height;

  graphicsContext.save();
  graphicsContext.imageSmoothingEnabled = event.interpolate;
  graphicsContext.setTransform(
    ux / event.width,
    uy / event.width,
    -vx / event.height,
    -vy / event.height,
    anchorX + vx,
    anchorY + vy,
  );
  graphicsContext.drawImage(bitmap, 0, 0);
  graphicsContext.restore();
}

function drawSegments(event: Extract<PublicGraphicsEvent, { readonly kind: "segments" }>): void {
  if (graphicsContext === null) return;
  graphicsContext.save();
  graphicsContext.lineCap = "round";
  graphicsContext.lineJoin = "round";
  for (const segment of event.segments) {
    graphicsContext.lineCap = segment.lineCap ?? "round";
    const dashScale = Math.max(1, segment.lineWidth);
    const dashes =
      segment.lineType === "solid"
        ? []
        : [...segment.lineType].map((digit) => Number.parseInt(digit, 16) * dashScale);
    graphicsContext.beginPath();
    graphicsContext.strokeStyle = segment.color;
    graphicsContext.lineWidth = segment.lineWidth;
    graphicsContext.setLineDash(dashes);
    graphicsContext.moveTo(graphicsPixelX(segment.x0), graphicsPixelY(segment.y0));
    graphicsContext.lineTo(graphicsPixelX(segment.x1), graphicsPixelY(segment.y1));
    graphicsContext.stroke();
  }
  graphicsContext.restore();
}

function drawPoints(event: Extract<PublicGraphicsEvent, { readonly kind: "points" }>): void {
  if (graphicsContext === null) return;
  const context = graphicsContext;
  const polygon = (
    centerX: number,
    centerY: number,
    vertices: readonly (readonly [number, number])[],
  ): void => {
    const first = vertices[0];
    if (first === undefined) return;
    context.beginPath();
    context.moveTo(centerX + first[0], centerY + first[1]);
    for (const vertex of vertices.slice(1)) {
      context.lineTo(centerX + vertex[0], centerY + vertex[1]);
    }
    context.closePath();
  };
  const square = (x: number, y: number, radius: number): void =>
    polygon(x, y, [
      [-radius, -radius],
      [radius, -radius],
      [radius, radius],
      [-radius, radius],
    ]);
  const diamond = (x: number, y: number, radius: number): void =>
    polygon(x, y, [
      [0, -radius],
      [radius, 0],
      [0, radius],
      [-radius, 0],
    ]);
  const triangle = (x: number, y: number, radius: number, upward: boolean): void => {
    const direction = upward ? 1 : -1;
    polygon(x, y, [
      [0, -direction * radius],
      [radius, direction * radius],
      [-radius, direction * radius],
    ]);
  };
  const circle = (x: number, y: number, radius: number): void => {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
  };
  const plus = (x: number, y: number, radius: number): void => {
    context.beginPath();
    context.moveTo(x - radius, y);
    context.lineTo(x + radius, y);
    context.moveTo(x, y - radius);
    context.lineTo(x, y + radius);
    context.stroke();
  };
  const cross = (x: number, y: number, radius: number): void => {
    context.beginPath();
    context.moveTo(x - radius, y - radius);
    context.lineTo(x + radius, y + radius);
    context.moveTo(x - radius, y + radius);
    context.lineTo(x + radius, y - radius);
    context.stroke();
  };

  context.save();
  context.lineCap = "round";
  context.lineJoin = "round";
  for (const point of event.points) {
    const x = graphicsPixelX(point.x);
    const y = graphicsPixelY(point.y);
    const radius = Math.max(1, 4 * point.size);
    context.strokeStyle = point.color;
    context.fillStyle = point.fill;
    context.lineWidth = point.lineWidth;
    if (typeof point.symbol === "string") {
      if (point.symbol === ".") {
        context.fillStyle = point.color;
        const side = Math.max(1, point.size);
        context.fillRect(x - side / 2, y - side / 2, side, side);
      } else {
        context.fillStyle = point.color;
        context.font = `${Math.max(1, 12 * point.size)}px sans-serif`;
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(point.symbol, x, y);
      }
      continue;
    }
    switch (point.symbol) {
      case 0:
        square(x, y, radius);
        context.stroke();
        break;
      case 1:
        circle(x, y, radius);
        context.stroke();
        break;
      case 2:
        triangle(x, y, radius, true);
        context.stroke();
        break;
      case 3:
        plus(x, y, radius);
        break;
      case 4:
        cross(x, y, radius);
        break;
      case 5:
        diamond(x, y, radius);
        context.stroke();
        break;
      case 6:
        triangle(x, y, radius, false);
        context.stroke();
        break;
      case 7:
        square(x, y, radius);
        context.stroke();
        cross(x, y, radius);
        break;
      case 8:
        plus(x, y, radius);
        cross(x, y, radius);
        break;
      case 9:
        diamond(x, y, radius);
        context.stroke();
        plus(x, y, radius);
        break;
      case 10:
        circle(x, y, radius);
        context.stroke();
        plus(x, y, radius);
        break;
      case 11:
        triangle(x, y, radius, true);
        context.stroke();
        triangle(x, y, radius, false);
        context.stroke();
        break;
      case 12:
        square(x, y, radius);
        context.stroke();
        plus(x, y, radius);
        break;
      case 13:
        circle(x, y, radius);
        context.stroke();
        cross(x, y, radius);
        break;
      case 14:
        square(x, y, radius);
        context.stroke();
        triangle(x, y, radius, false);
        context.stroke();
        break;
      case 15:
        context.fillStyle = point.color;
        square(x, y, radius);
        context.fill();
        break;
      case 16:
        context.fillStyle = point.color;
        circle(x, y, radius);
        context.fill();
        break;
      case 17:
        context.fillStyle = point.color;
        triangle(x, y, radius, true);
        context.fill();
        break;
      case 18:
        context.fillStyle = point.color;
        diamond(x, y, radius);
        context.fill();
        break;
      case 19:
        context.fillStyle = point.color;
        circle(x, y, radius);
        context.fill();
        context.stroke();
        break;
      case 20:
        context.fillStyle = point.color;
        circle(x, y, (radius * 2) / 3);
        context.fill();
        break;
      case 21:
        circle(x, y, radius);
        context.fill();
        context.stroke();
        break;
      case 22:
        square(x, y, radius);
        context.fill();
        context.stroke();
        break;
      case 23:
        diamond(x, y, radius);
        context.fill();
        context.stroke();
        break;
      case 24:
        triangle(x, y, radius, true);
        context.fill();
        context.stroke();
        break;
      case 25:
        triangle(x, y, radius, false);
        context.fill();
        context.stroke();
        break;
    }
  }
  context.restore();
}

function drawText(event: Extract<PublicGraphicsEvent, { readonly kind: "text" }>): void {
  if (graphicsContext === null) return;
  const context = graphicsContext;
  context.save();
  for (const label of event.labels) {
    const x = graphicsPixelX(label.x);
    const y = graphicsPixelY(label.y);
    const pixels = Math.max(1, 12 * label.size);
    const style = label.font === 3 || label.font === 4 ? "italic " : "";
    const weight = label.font === 2 || label.font === 4 ? "bold " : "";
    const family = label.family.trim() === "" ? "sans-serif" : JSON.stringify(label.family);
    context.font = `${style}${weight}${pixels}px ${family}`;
    context.fillStyle = label.color;
    context.textAlign = "left";
    context.textBaseline = "alphabetic";
    const metrics = context.measureText(label.label);
    const width = metrics.width;
    const ascent = metrics.actualBoundingBoxAscent || pixels * 0.8;
    const descent = metrics.actualBoundingBoxDescent || pixels * 0.2;
    context.save();
    context.translate(x, y);
    context.rotate((-label.rotation * Math.PI) / 180);
    if (label.position === undefined) {
      context.fillText(
        label.label,
        -width * label.horizontalAdjustment,
        ascent * label.verticalAdjustment,
      );
    } else {
      const distance = pixels * label.offset;
      if (label.position === 1) {
        context.fillText(label.label, -width / 2, distance + ascent);
      } else if (label.position === 2) {
        context.fillText(label.label, -distance - width, (ascent - descent) / 2);
      } else if (label.position === 3) {
        context.fillText(label.label, -width / 2, -distance - descent);
      } else {
        context.fillText(label.label, distance, (ascent - descent) / 2);
      }
    }
    context.restore();
  }
  context.restore();
}

function drawPolygons(event: Extract<PublicGraphicsEvent, { readonly kind: "polygon" }>): void {
  if (graphicsContext === null) return;
  graphicsContext.save();
  graphicsContext.lineCap = "round";
  graphicsContext.lineJoin = "round";
  for (const polygon of event.polygons) {
    graphicsContext.beginPath();
    let open = false;
    for (let index = 0; index < polygon.x.length; index += 1) {
      const x = polygon.x[index];
      const y = polygon.y[index];
      if (x === undefined || y === undefined) continue;
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        if (open) graphicsContext.closePath();
        open = false;
        continue;
      }
      if (open) graphicsContext.lineTo(graphicsPixelX(x), graphicsPixelY(y));
      else {
        graphicsContext.moveTo(graphicsPixelX(x), graphicsPixelY(y));
        open = true;
      }
    }
    if (open) graphicsContext.closePath();
    if (!polygon.fill.endsWith("00")) {
      graphicsContext.fillStyle = polygon.fill;
      graphicsContext.fill(polygon.fillRule);
    }
    if (polygon.hatch !== undefined && !polygon.hatch.color.endsWith("00")) {
      graphicsContext.save();
      graphicsContext.clip(polygon.fillRule);
      graphicsContext.strokeStyle = polygon.hatch.color;
      graphicsContext.lineWidth = polygon.lineWidth;
      graphicsContext.setLineDash([]);
      const points = polygon.x.flatMap((x, index) => {
        const y = polygon.y[index];
        return y === undefined || !Number.isFinite(x) || !Number.isFinite(y)
          ? []
          : [[graphicsPixelX(x), graphicsPixelY(y)] as const];
      });
      for (const [start, end] of polygonHatchSegments(
        points,
        polygon.hatch.density,
        polygon.hatch.angle,
        96,
      )) {
        graphicsContext.beginPath();
        graphicsContext.moveTo(start[0], start[1]);
        graphicsContext.lineTo(end[0], end[1]);
        graphicsContext.stroke();
      }
      graphicsContext.restore();
    }
    if (!polygon.border.endsWith("00")) {
      const dashScale = Math.max(1, polygon.lineWidth);
      const dashes =
        polygon.lineType === "solid"
          ? []
          : [...polygon.lineType].map((digit) => Number.parseInt(digit, 16) * dashScale);
      graphicsContext.strokeStyle = polygon.border;
      graphicsContext.lineWidth = polygon.lineWidth;
      graphicsContext.setLineDash(dashes);
      graphicsContext.stroke();
    }
  }
  graphicsContext.restore();
}

function polygonHatchSegments(
  points: readonly (readonly [number, number])[],
  density: number,
  angle: number,
  unitsPerInch: number,
): readonly (readonly [readonly [number, number], readonly [number, number]])[] {
  if (points.length < 3 || !(density > 0)) return [];
  const radians = (-angle * Math.PI) / 180;
  const tangent = [Math.cos(radians), Math.sin(radians)] as const;
  const normal = [-tangent[1], tangent[0]] as const;
  const tangentProjections = points.map(([x, y]) => x * tangent[0] + y * tangent[1]);
  const normalProjections = points.map(([x, y]) => x * normal[0] + y * normal[1]);
  const minimumTangent = Math.min(...tangentProjections) - 2;
  const maximumTangent = Math.max(...tangentProjections) + 2;
  const minimumNormal = Math.min(...normalProjections);
  const maximumNormal = Math.max(...normalProjections);
  const spacing = Math.max(0.25, unitsPerInch / density);
  const first = Math.ceil(minimumNormal / spacing) * spacing;
  const segments: (readonly [readonly [number, number], readonly [number, number]])[] = [];
  for (let offset = first; offset <= maximumNormal + spacing * 1e-9; offset += spacing) {
    segments.push([
      [
        tangent[0] * minimumTangent + normal[0] * offset,
        tangent[1] * minimumTangent + normal[1] * offset,
      ],
      [
        tangent[0] * maximumTangent + normal[0] * offset,
        tangent[1] * maximumTangent + normal[1] * offset,
      ],
    ]);
  }
  return segments;
}

function drawBox(event: Extract<PublicGraphicsEvent, { readonly kind: "box" }>): void {
  if (graphicsContext === null) return;
  const inset = event.lineWidth / 2;
  const left = inset;
  const right = graphics.width - inset;
  const top = inset;
  const bottom = graphics.height - inset;
  const endpoints = {
    top: [left, top, right, top],
    right: [right, top, right, bottom],
    bottom: [right, bottom, left, bottom],
    left: [left, bottom, left, top],
  } as const;
  const dashScale = Math.max(1, event.lineWidth);
  const dashes =
    event.lineType === "solid"
      ? []
      : [...event.lineType].map((digit) => Number.parseInt(digit, 16) * dashScale);

  graphicsContext.save();
  graphicsContext.strokeStyle = event.color;
  graphicsContext.lineWidth = event.lineWidth;
  graphicsContext.lineCap = "butt";
  graphicsContext.lineJoin = "miter";
  graphicsContext.setLineDash(dashes);
  for (const edge of event.edges) {
    const [x0, y0, x1, y1] = endpoints[edge];
    graphicsContext.beginPath();
    graphicsContext.moveTo(x0, y0);
    graphicsContext.lineTo(x1, y1);
    graphicsContext.stroke();
  }
  graphicsContext.restore();
}

function drawBoxplot(event: Extract<PublicGraphicsEvent, { readonly kind: "boxplot" }>): void {
  if (graphicsContext === null) return;
  const xPixel = graphicsPixelX;
  const yPixel = graphicsPixelY;

  graphicsContext.save();
  graphicsContext.lineCap = "butt";
  graphicsContext.lineJoin = "miter";
  for (const group of event.groups) {
    const [lowerWhisker, lowerHinge, median, upperHinge, upperWhisker] = group.stats;
    const [lowerConfidence, upperConfidence] = group.confidence;
    const halfWidth = group.width / 2;
    const innerHalfWidth = halfWidth / 2;
    const point = (category: number, value: number): readonly [number, number] =>
      event.horizontal ? [xPixel(value), yPixel(category)] : [xPixel(category), yPixel(value)];
    const body = event.notch
      ? [
          point(group.center - halfWidth, lowerHinge),
          point(group.center - halfWidth, lowerConfidence),
          point(group.center - innerHalfWidth, median),
          point(group.center - halfWidth, upperConfidence),
          point(group.center - halfWidth, upperHinge),
          point(group.center + halfWidth, upperHinge),
          point(group.center + halfWidth, upperConfidence),
          point(group.center + innerHalfWidth, median),
          point(group.center + halfWidth, lowerConfidence),
          point(group.center + halfWidth, lowerHinge),
        ]
      : [
          point(group.center - halfWidth, lowerHinge),
          point(group.center - halfWidth, upperHinge),
          point(group.center + halfWidth, upperHinge),
          point(group.center + halfWidth, lowerHinge),
        ];
    graphicsContext.strokeStyle = group.border;
    graphicsContext.fillStyle = group.fill;
    graphicsContext.lineWidth = group.lineWidth;
    graphicsContext.setLineDash(legendLineDashes(group.lineType, group.lineWidth));
    graphicsContext.beginPath();
    const first = body[0];
    if (first === undefined) continue;
    graphicsContext.moveTo(first[0], first[1]);
    for (const coordinate of body.slice(1)) graphicsContext.lineTo(coordinate[0], coordinate[1]);
    graphicsContext.closePath();
    graphicsContext.fill();
    graphicsContext.stroke();

    const line = (start: readonly [number, number], end: readonly [number, number]): void => {
      graphicsContext?.beginPath();
      graphicsContext?.moveTo(start[0], start[1]);
      graphicsContext?.lineTo(end[0], end[1]);
      graphicsContext?.stroke();
    };
    line(point(group.center, lowerWhisker), point(group.center, lowerHinge));
    line(point(group.center, upperHinge), point(group.center, upperWhisker));
    line(
      point(group.center - innerHalfWidth, lowerWhisker),
      point(group.center + innerHalfWidth, lowerWhisker),
    );
    line(
      point(group.center - innerHalfWidth, upperWhisker),
      point(group.center + innerHalfWidth, upperWhisker),
    );
    line(
      point(group.center - (event.notch ? innerHalfWidth : halfWidth), median),
      point(group.center + (event.notch ? innerHalfWidth : halfWidth), median),
    );
    graphicsContext.setLineDash([]);
    for (const outlier of group.outliers) {
      const [x, y] = point(group.center, outlier);
      graphicsContext.beginPath();
      graphicsContext.arc(x, y, Math.max(2.5, group.lineWidth * 1.5), 0, Math.PI * 2);
      graphicsContext.stroke();
    }
  }
  graphicsContext.restore();
}

function drawLegend(event: Extract<PublicGraphicsEvent, { readonly kind: "legend" }>): void {
  if (graphicsContext === null) return;
  const fontSize = Math.max(8, 13 * event.cex);
  const rowHeight = fontSize * 1.5;
  const symbolWidth = fontSize * 2.4;
  const padding = fontSize * 0.55;
  const rows = Math.ceil(event.entries.length / event.columns);
  graphicsContext.save();
  graphicsContext.font = `${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  graphicsContext.textBaseline = "middle";
  const maximumTextWidth = Math.max(
    1,
    ...event.entries.map((entry) => graphicsContext?.measureText(entry.label).width ?? 0),
    event.title === undefined ? 0 : graphicsContext.measureText(event.title).width,
  );
  const columnWidth = symbolWidth + maximumTextWidth + padding;
  const width = event.columns * columnWidth + padding * 2;
  const height = (rows + (event.title === undefined ? 0 : 1)) * rowHeight + padding * 2;
  const [left, top] = legendCanvasTopLeft(event, width, height);

  if (event.box) {
    graphicsContext.fillStyle = event.background;
    graphicsContext.fillRect(left, top, width, height);
    graphicsContext.strokeStyle = "#000000FF";
    graphicsContext.lineWidth = 1;
    graphicsContext.setLineDash([]);
    graphicsContext.strokeRect(left, top, width, height);
  }
  if (event.title !== undefined) {
    graphicsContext.fillStyle = event.entries[0]?.textColor ?? "#000000FF";
    graphicsContext.textAlign = "center";
    graphicsContext.fillText(event.title, left + width / 2, top + padding + rowHeight / 2);
  }
  graphicsContext.textAlign = "left";
  const titleRows = event.title === undefined ? 0 : 1;
  for (let index = 0; index < event.entries.length; index += 1) {
    const entry = event.entries[index];
    if (entry === undefined) continue;
    const column = Math.floor(index / rows);
    const row = index % rows;
    const x = left + padding + column * columnWidth;
    const y = top + padding + (titleRows + row + 0.5) * rowHeight;
    if (entry.fill !== undefined) {
      const swatchWidth = symbolWidth * 0.58;
      const swatchHeight = rowHeight * 0.62;
      graphicsContext.fillStyle = entry.fill;
      graphicsContext.fillRect(x, y - swatchHeight / 2, swatchWidth, swatchHeight);
      if (entry.border !== undefined) {
        graphicsContext.strokeStyle = entry.border;
        graphicsContext.lineWidth = 1;
        graphicsContext.setLineDash([]);
        graphicsContext.strokeRect(x, y - swatchHeight / 2, swatchWidth, swatchHeight);
      }
    }
    if (entry.lineType !== undefined && entry.lineWidth !== undefined) {
      graphicsContext.beginPath();
      graphicsContext.strokeStyle = entry.color;
      graphicsContext.lineWidth = entry.lineWidth;
      graphicsContext.setLineDash(legendLineDashes(entry.lineType, entry.lineWidth));
      graphicsContext.moveTo(x, y);
      graphicsContext.lineTo(x + symbolWidth * 0.72, y);
      graphicsContext.stroke();
    }
    if (entry.pointSymbol !== undefined) {
      drawLegendPoint(x + symbolWidth * 0.36, y, entry.pointSymbol, entry.color, fontSize);
    }
    graphicsContext.fillStyle = entry.textColor;
    graphicsContext.fillText(entry.label, x + symbolWidth, y);
  }
  graphicsContext.restore();
}

function legendCanvasTopLeft(
  event: Extract<PublicGraphicsEvent, { readonly kind: "legend" }>,
  width: number,
  height: number,
): readonly [number, number] {
  if (event.position.kind === "coordinates") {
    return [graphicsPixelX(event.position.x), graphicsPixelY(event.position.y)];
  }
  const insetX = event.position.inset[0] * graphics.width;
  const insetY = event.position.inset[1] * graphics.height;
  const left = event.position.value.endsWith("left")
    ? insetX
    : event.position.value.endsWith("right")
      ? graphics.width - insetX - width
      : (graphics.width - width) / 2;
  const top = event.position.value.startsWith("bottom")
    ? graphics.height - insetY - height
    : event.position.value.startsWith("top")
      ? insetY
      : (graphics.height - height) / 2;
  return [left, top];
}

function legendLineDashes(lineType: string, lineWidth: number): readonly number[] {
  if (lineType === "solid") return [];
  const scale = Math.max(1, lineWidth);
  return [...lineType].map((digit) => Number.parseInt(digit, 16) * scale);
}

function drawLegendPoint(x: number, y: number, symbol: string, color: string, size: number): void {
  if (graphicsContext === null) return;
  graphicsContext.strokeStyle = color;
  graphicsContext.fillStyle = color;
  graphicsContext.lineWidth = Math.max(1, size / 12);
  graphicsContext.setLineDash([]);
  const radius = size * 0.28;
  graphicsContext.beginPath();
  if (symbol === "1") {
    graphicsContext.arc(x, y, radius, 0, Math.PI * 2);
    graphicsContext.stroke();
    return;
  }
  if (symbol === "2") {
    graphicsContext.moveTo(x, y - radius);
    graphicsContext.lineTo(x - radius, y + radius);
    graphicsContext.lineTo(x + radius, y + radius);
    graphicsContext.closePath();
    graphicsContext.stroke();
    return;
  }
  if (symbol === "3" || symbol === "4") {
    const diagonal = symbol === "4";
    const offset = diagonal ? radius / Math.sqrt(2) : radius;
    graphicsContext.moveTo(x - offset, y - (diagonal ? offset : 0));
    graphicsContext.lineTo(x + offset, y + (diagonal ? offset : 0));
    graphicsContext.moveTo(x - (diagonal ? offset : 0), y + offset);
    graphicsContext.lineTo(x + (diagonal ? offset : 0), y - offset);
    graphicsContext.stroke();
    return;
  }
  if (/^\d+$/u.test(symbol)) {
    graphicsContext.arc(x, y, radius, 0, Math.PI * 2);
    graphicsContext.fill();
    return;
  }
  graphicsContext.font = `${size}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  graphicsContext.textAlign = "center";
  graphicsContext.textBaseline = "middle";
  graphicsContext.fillText(symbol, x, y);
  graphicsContext.textAlign = "left";
}

function resetGraphics(): void {
  graphicsCount.textContent = "0";
  graphicsEmpty.hidden = false;
  graphicsWindow = { xlim: [0, 1], ylim: [0, 1] };
  graphicsContext?.clearRect(0, 0, graphics.width, graphics.height);
}

function resetDataViews(): void {
  dataViewCount.textContent = "0";
  dataViews.replaceChildren(emptyMessage("No data-view events."));
}

function resetBrowseRequests(): void {
  for (const objectUrl of browseObjectUrls) URL.revokeObjectURL(objectUrl);
  browseObjectUrls = [];
  browseCount.textContent = "0";
  browseRequests.replaceChildren(emptyMessage("No browse requests."));
}

function renderError(error: unknown): void {
  errors.replaceChildren();
  errorCount.textContent = "1";
  const item = document.createElement("p");
  item.className = "message error";
  if (error instanceof Error) {
    const code =
      "code" in error && typeof (error as { readonly code?: unknown }).code === "string"
        ? `${(error as { readonly code: string }).code} · `
        : "";
    item.textContent = `${code}${error.message}`;
  } else {
    item.textContent = String(error);
  }
  errors.append(item);
}

function clearMessages(): void {
  consoleOutput.textContent = "No textual output.";
  warnings.replaceChildren(emptyMessage("No warnings."));
  errors.replaceChildren(emptyMessage("No errors."));
  warningCount.textContent = "0";
  errorCount.textContent = "0";
}

function emptyMessage(text: string): HTMLParagraphElement {
  const item = document.createElement("p");
  item.className = "empty";
  item.textContent = text;
  return item;
}

function formatValue(value: unknown): string {
  if (isNA(value)) return "NA";
  if (isComplex(value)) {
    return `${String(value.real)}${value.imaginary < 0 ? "" : "+"}${String(value.imaginary)}i`;
  }
  if (isRaw(value)) {
    return Array.from(value.bytes, (byte) => byte.toString(16).padStart(2, "0")).join(" ");
  }
  if (typeof value === "number" && Number.isNaN(value)) return "NaN";
  if (Array.isArray(value)) {
    return `[${value.map((item) => formatValue(item)).join(", ")}]`;
  }
  return typeof value === "string" ? JSON.stringify(value) : String(value);
}

function setBusy(busy: boolean): void {
  enableControls(!busy);
  interruptButton.disabled = !busy;
  if (busy) setStatus("running", "Evaluating in Worker…");
}

function enableControls(enabled: boolean): void {
  openButton.disabled = !enabled;
  closeButton.disabled = !enabled;
  for (const button of exampleList.querySelectorAll("button"))
    button.disabled = !enabled || !!project;
  runButton.disabled = !enabled;
  resetButton.disabled = !enabled;
  interruptButton.disabled = true;
}

function setStatus(state: "loading" | "ready" | "running" | "error", text: string): void {
  status.textContent = text;
  statusDot.dataset.state = state;
}

function element<T extends HTMLElement>(id: string): T {
  const value = document.getElementById(id);
  if (value === null) throw new Error(`Missing required playground element #${id}`);
  return value as T;
}
