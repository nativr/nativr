import type { RGraphicsEvent, RGraphicsPolygon, RGraphicsText } from "@nativr/runtime";

import { VectorGraphicsCanvas } from "./vector-device.js";
export interface SvgRenderOptions {
  readonly width: number;
  readonly height: number;
  readonly background: string;
  readonly pointsize: number;
  readonly family: string;
  readonly events: readonly (RGraphicsEvent & {
    readonly clip?: readonly [number, number, number, number];
  })[];
  readonly checkpoint: () => void;
  readonly unsupported?: (message: string) => never;
}

class SvgCanvas extends VectorGraphicsCanvas {
  constructor(
    private readonly options: SvgRenderOptions,
    private readonly body: string[],
  ) {
    super({
      region: { x: 0, y: 0, width: options.width, height: options.height },
      pointsize: options.pointsize,
      checkpoint: options.checkpoint,
    });
  }
  // Scope clipping to each data layer. Axes, legends and titles use the
  // same coordinate transform but may intentionally extend into margins.
  public renderLayers(events: SvgRenderOptions["events"]): void {
    let id = 0;
    for (const event of events) {
      if (event.clip) {
        const [l, r, b, t] = event.clip;
        const x0 = this.x(l),
          x1 = this.x(r),
          y0 = this.y(b),
          y1 = this.y(t);
        const x = Math.min(x0, x1),
          y = this.options.height - Math.max(y0, y1);
        const width = Math.abs(x1 - x0),
          height = Math.abs(y1 - y0);
        id++;
        this.body.push(
          `<defs><clipPath id="plot-${id}"><rect x="${fixed(x)}" y="${fixed(y)}" width="${fixed(width)}" height="${fixed(height)}"/></clipPath></defs>`,
          `<g clip-path="url(#plot-${id})">`,
        );
      }
      super.render([event]);
      if (event.clip) this.body.push("</g>");
    }
  }
  protected line(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: string,
    width: number,
    type: string,
    cap?: "round" | "butt" | "square",
  ) {
    const stroke = svgPaint(color);
    if (stroke.opacity && type !== "blank")
      this.body.push(
        `<line x1="${fixed(x0)}" y1="${fixed(this.options.height - y0)}" x2="${fixed(x1)}" y2="${fixed(this.options.height - y1)}" ${strokeAttributes(stroke, width, type, cap)}/>`,
      );
  }
  protected circle(x: number, y: number, r: number, color: string, border: string, width: number) {
    const fill = svgPaint(color);
    this.body.push(
      `<circle cx="${fixed(x)}" cy="${fixed(this.options.height - y)}" r="${fixed(r)}" fill="${fill.colour}"${opacityAttribute("fill", fill.opacity)} ${strokeAttributes(svgPaint(border), width, "solid").replace(' fill="none"', "")}/>`,
    );
  }
  protected path(
    points: readonly (readonly [number, number])[],
    fill: string,
    border: string,
    lineWidth: number,
    lineType: string,
    fillRule: "nonzero" | "evenodd" = "nonzero",
  ) {
    this.body.push(
      renderPolygon(
        {
          x: points.map((p) => p[0]),
          y: points.map((p) => p[1]),
          fill,
          border,
          lineWidth,
          lineType,
          fillRule,
        },
        (v) => v,
        (v) => this.options.height - v,
        this.options,
      ),
    );
  }
  protected polygon(polygon: RGraphicsPolygon) {
    this.body.push(
      renderPolygon(
        polygon,
        (v) => this.x(v),
        (v) => this.options.height - this.y(v),
        this.options,
      ),
    );
  }
  protected raster(): never {
    return unsupported(
      this.options,
      "svg() raster embedding is outside the current browser vector-device subset.",
    );
  }
  protected drawText(
    x: number,
    y: number,
    label: string,
    color: string,
    size: number,
    font: 1 | 2 | 3 | 4,
    rotation: number,
    horizontalAdjustment: number,
    verticalAdjustment: number,
    family = "",
  ) {
    this.body.push(
      renderText(
        {
          x,
          y,
          label,
          color,
          size,
          font,
          rotation,
          horizontalAdjustment,
          verticalAdjustment,
          family,
          offset: 0,
        },
        (v) => v,
        (v) => this.options.height - v,
        this.options,
      ),
    );
  }
}

/** Encode the owned graphics journal as a standalone UTF-8 SVG document. */
export function renderGraphicsSvg(options: SvgRenderOptions): Uint8Array {
  const body: string[] = [];
  const background = svgPaint(options.background);
  if (background.opacity > 0) {
    body.push(
      `<rect x="0" y="0" width="${fixed(options.width)}" height="${fixed(options.height)}" fill="${background.colour}"${opacityAttribute("fill", background.opacity)}/>`,
    );
  }

  new SvgCanvas(options, body).renderLayers(options.events);
  const document = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${fixed(options.width / 72)}in" height="${fixed(options.height / 72)}in" viewBox="0 0 ${fixed(options.width)} ${fixed(options.height)}">`,
    ...body,
    "</svg>",
    "",
  ].join("\n");
  return encodeUtf8(document);
}

function encodeUtf8(source: string): Uint8Array {
  const Encoder = (
    globalThis as typeof globalThis & {
      readonly TextEncoder: new () => { readonly encode: (input: string) => Uint8Array };
    }
  ).TextEncoder;
  return new Encoder().encode(source);
}

interface SvgPaint {
  readonly colour: string;
  readonly opacity: number;
}

function svgPaint(source: string): SvgPaint {
  const match = /^#([0-9a-f]{6})([0-9a-f]{2})$/iu.exec(source);
  if (match === null) return { colour: source, opacity: source === "transparent" ? 0 : 1 };
  return {
    colour: `#${match[1]}`,
    opacity: Number.parseInt(match[2] ?? "ff", 16) / 255,
  };
}

function opacityAttribute(target: "fill" | "stroke", opacity: number): string {
  return opacity >= 1 ? "" : ` ${target}-opacity="${fixed(opacity)}"`;
}

function strokeAttributes(
  paint: SvgPaint,
  width: number,
  lineType: string,
  lineCap?: "round" | "butt" | "square",
): string {
  const dash = svgDash(lineType, width);
  const cap = lineCap === undefined ? "" : ` stroke-linecap="${lineCap}"`;
  return `stroke="${paint.colour}"${opacityAttribute("stroke", paint.opacity)} stroke-width="${fixed(Math.max(0.01, width * 0.75))}"${cap}${dash} fill="none"`;
}

function svgDash(lineType: string, width: number): string {
  if (lineType === "solid") return "";
  const digits = [...lineType].map((digit) => Number.parseInt(digit, 16));
  if (digits.some((digit) => !Number.isFinite(digit))) return "";
  return ` stroke-dasharray="${digits.map((digit) => fixed(Math.max(1, digit) * Math.max(0.75, width))).join(" ")}"`;
}

function renderPolygon(
  polygon: RGraphicsPolygon,
  x: (value: number) => number,
  y: (value: number) => number,
  options: SvgRenderOptions,
): string {
  if (polygon.hatch !== undefined) {
    unsupported(options, "svg() density hatching awaits the wider browser vector-device subset.");
  }
  const fill = svgPaint(polygon.fill);
  const stroke = svgPaint(polygon.border);
  const rings: string[][] = [[]];
  for (let index = 0; index < Math.min(polygon.x.length, polygon.y.length); index += 1) {
    const sourceX = polygon.x[index]!;
    const sourceY = polygon.y[index]!;
    if (!Number.isFinite(sourceX) || !Number.isFinite(sourceY)) {
      if ((rings.at(-1)?.length ?? 0) > 0) rings.push([]);
      continue;
    }
    rings.at(-1)!.push(`${fixed(x(sourceX))},${fixed(y(sourceY))}`);
  }
  const path = rings
    .filter((ring) => ring.length >= 3)
    .map((ring) => `M ${ring.join(" L ")} Z`)
    .join(" ");
  const strokePart =
    stroke.opacity === 0 || polygon.lineType === "blank"
      ? 'stroke="none"'
      : strokeAttributes(stroke, polygon.lineWidth, polygon.lineType).replace(' fill="none"', "");
  return `<path d="${path}" fill="${fill.colour}"${opacityAttribute("fill", fill.opacity)} ${strokePart} fill-rule="${polygon.fillRule}"/>`;
}

function unsupported(options: SvgRenderOptions, message: string): never {
  if (options.unsupported !== undefined) return options.unsupported(message);
  throw new Error(message);
}

function renderText(
  label: RGraphicsText,
  x: (value: number) => number,
  y: (value: number) => number,
  options: SvgRenderOptions,
): string {
  const paint = svgPaint(label.color);
  const anchor =
    label.horizontalAdjustment <= 0.25
      ? "start"
      : label.horizontalAdjustment >= 0.75
        ? "end"
        : "middle";
  const style =
    label.font === 2
      ? ' font-weight="bold"'
      : label.font === 3
        ? ' font-style="italic"'
        : label.font === 4
          ? ' font-weight="bold" font-style="italic"'
          : "";
  const px = x(label.x);
  const py = y(label.y);
  const transform =
    label.rotation === 0
      ? ""
      : ` transform="rotate(${fixed(-label.rotation)} ${fixed(px)} ${fixed(py)})"`;
  return `<text x="${fixed(px)}" y="${fixed(py)}" text-anchor="${anchor}" dominant-baseline="middle" fill="${paint.colour}"${opacityAttribute("fill", paint.opacity)} font-family="${xml(label.family || options.family)}" font-size="${fixed(label.size * options.pointsize)}"${style}${transform}>${xml(label.label)}</text>`;
}

function xml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function fixed(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = Math.round(value * 1e6) / 1e6;
  return Object.is(rounded, -0) ? "0" : String(rounded);
}
