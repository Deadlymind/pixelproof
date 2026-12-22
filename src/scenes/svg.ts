// Writes the invented screens as SVG files while the site is built. They stand
// in the markup, so there is something to see before any script has run.
import { chart } from "./chart";
import { height, type Scene, width } from "./fogbell";
import { logbook } from "./logbook";
import { Pen } from "./pen";
import { exampleChanges, tonight } from "./tonight";
import { drawSmall, wall, wallHeight, wallWidth } from "./wall";

type Matrix = [number, number, number, number, number, number];
const times = (a: Matrix, b: Matrix): Matrix => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const short = (value: number): string => String(Math.round(value * 100) / 100);
const plain = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
/** "rgb(0 0 0 / .3)" is not known to every reader of SVG. */
function ink(name: "fill" | "stroke", colour: string): string {
  const [, r, g, b, alpha] = /^rgb\((\d+) (\d+) (\d+)(?: \/ ([\d.]+))?\)$/.exec(colour) ?? [];
  return b === undefined ? `${name}="${colour}"` : `${name}="rgb(${r},${g},${b})"${alpha ? ` ${name}-opacity="${alpha}"` : ""}`;
}
const narrow = /[il.,:;'| ]/;
const broad = /[mwMW%]/;

/** As much of a canvas as the pen needs, with SVG coming out of it. */
class Recorder {
  readonly shapes: string[] = [];
  readonly clips: string[] = [];
  fillStyle = "#000";
  strokeStyle = "#000";
  lineWidth = 1;
  lineCap = "butt";
  lineJoin = "miter";
  direction = "ltr";
  font = "10px sans-serif";
  textAlign = "left";
  textBaseline = "alphabetic";
  globalAlpha = 1;
  private at: Matrix = [1, 0, 0, 1, 0, 0];
  private cut: readonly number[] = [];
  private path = "";
  private dash: number[] = [];
  private readonly kept: Partial<Recorder & { state: [Matrix, readonly number[], number[]] }>[] = [];

  save(): void {
    const { fillStyle, strokeStyle, lineWidth, lineCap, lineJoin, font, textAlign, globalAlpha } = this;
    this.kept.push({ fillStyle, strokeStyle, lineWidth, lineCap, lineJoin, font, textAlign, globalAlpha, state: [this.at, this.cut, this.dash] });
  }
  restore(): void {
    const { state, ...style } = this.kept.pop() ?? {};
    Object.assign(this, style);
    if (state) [this.at, this.cut, this.dash] = state;
  }
  translate(x: number, y: number): void {
    this.at = times(this.at, [1, 0, 0, 1, x, y]);
  }
  rotate(turn: number): void {
    this.at = times(this.at, [Math.cos(turn), Math.sin(turn), -Math.sin(turn), Math.cos(turn), 0, 0]);
  }
  scale(x: number, y: number): void {
    this.at = times(this.at, [x, 0, 0, y, 0, 0]);
  }
  setLineDash(dash: number[]): void {
    this.dash = dash;
  }
  beginPath(): void {
    this.path = "";
  }
  roundRect(x: number, y: number, w: number, h: number, radius: number | number[] = 0): void {
    const round = Array.isArray(radius) ? radius : [radius, radius, radius, radius];
    const [a, b, c, d] = round.length === 4 ? round : [round[0], round[0], round[0], round[0]];
    const fit = Math.min(1, w / (a + b || 1), w / (c + d || 1), h / (a + d || 1), h / (b + c || 1));
    const corner = (r: number, right: number, down: number) => (r ? `a${short(r * fit)} ${short(r * fit)} 0 0 1 ${short(right * r * fit)} ${short(down * r * fit)}` : "");
    this.path += `M${short(x + a * fit)} ${short(y)}H${short(x + w - b * fit)}${corner(b, 1, 1)}V${short(y + h - c * fit)}${corner(c, -1, 1)}H${short(x + d * fit)}${corner(d, -1, -1)}V${short(y + a * fit)}${corner(a, 1, -1)}Z`;
  }
  arc(x: number, y: number, r: number, from: number, to: number): void {
    const point = (turn: number) => `${short(x + r * Math.cos(turn))} ${short(y + r * Math.sin(turn))}`;
    const half = `A${short(r)} ${short(r)} 0`;
    this.path += to - from >= Math.PI * 2 - 1e-6 ? `M${point(0)}${half} 1 1 ${point(Math.PI)}${half} 1 1 ${point(0)}Z` : `${this.path ? "L" : "M"}${point(from)}${half} ${to - from > Math.PI ? 1 : 0} 1 ${point(to)}`;
  }
  clip(): void {
    this.clips.push(`<clipPath id="c${this.clips.length}"><path${this.place()} d="${this.path}"/></clipPath>`);
    this.cut = [...this.cut, this.clips.length - 1];
  }
  fill(shape?: { d: string }): void {
    this.put(`<path${this.place()} d="${shape?.d ?? this.path}" ${ink("fill", this.fillStyle)}/>`);
  }
  stroke(shape?: { d: string }): void {
    const dash = this.dash.length ? ` stroke-dasharray="${this.dash.join(" ")}"` : "";
    this.put(`<path${this.place()} d="${shape?.d ?? this.path}" fill="none" ${ink("stroke", this.strokeStyle)} stroke-width="${short(this.lineWidth)}" stroke-linecap="${this.lineCap}" stroke-linejoin="${this.lineJoin}"${dash}/>`);
  }
  /** There is no typeface to measure here, only an estimate from the kind of letters. */
  measureText(text: string): { width: number } {
    return { width: [...text].reduce((sum, letter) => sum + (narrow.test(letter) ? 0.27 : broad.test(letter) ? 0.84 : /[A-Z0-9]/.test(letter) ? 0.6 : 0.52), 0) * this.size };
  }
  fillText(text: string, x: number, y: number): void {
    const anchor = { left: "", center: ' text-anchor="middle"', right: ' text-anchor="end"' }[this.textAlign] ?? "";
    this.put(`<text${this.place()} x="${short(x)}" y="${short(y)}" font-size="${this.size}" font-weight="${Number.parseInt(this.font, 10) || 400}"${anchor} ${ink("fill", this.fillStyle)}>${plain(text)}</text>`);
  }
  private get size(): number {
    return Number(/([\d.]+)px/.exec(this.font)?.[1] ?? 10);
  }
  private place(): string {
    const [a, b, c, d, e, f] = this.at.map(short);
    if (`${a}${b}${c}${d}` !== "1001") return ` transform="matrix(${this.at.map((value) => Math.round(value * 1e4) / 1e4).join(" ")})"`;
    return e === "0" && f === "0" ? "" : ` transform="translate(${e} ${f})"`;
  }
  private put(shape: string): void {
    this.shapes.push(this.cut.reduceRight((inner, clip) => `<g clip-path="url(#c${clip})">${inner}</g>`, shape));
  }
}

class PlainPen extends Pen {
  // The recorder keeps the path as it was written.
  protected override shape(path: string): Path2D {
    return { d: path } as unknown as Path2D;
  }
}

function record(wide: number, tall: number, draw: (pen: Pen) => void, filter?: string): string {
  const recorder = new Recorder();
  draw(new PlainPen(recorder as unknown as CanvasRenderingContext2D, "sans-serif"));
  const defs = recorder.clips.join("") + (filter ? `<filter id="f" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">${filter}</filter>` : "");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${tall}" width="${wide}" height="${tall}" font-family="'Host Grotesk', 'Segoe UI', system-ui, sans-serif"><defs>${defs}</defs><g${filter ? ' filter="url(#f)"' : ""}>${recorder.shapes.join("")}</g></svg>`;
}

/**
 * The screen compared with itself, half a unit lower: one pixel in a picture of
 * twice the size. The difference becomes magenta, the rest fades to grey.
 */
const shifted = [
  '<feOffset in="SourceGraphic" dy=".5" result="b"/><feBlend in="SourceGraphic" in2="b" mode="difference" result="d"/>',
  '<feColorMatrix in="d" values="0 0 0 0 .84 0 0 0 0 0 0 0 0 0 .42 2.4 2.4 2.4 0 -.35" result="m"/>',
  '<feColorMatrix in="SourceGraphic" values=".09 .18 .03 0 .7 .09 .18 .03 0 .7 .09 .18 .03 0 .7 0 0 0 1 0" result="g"/>',
  '<feMerge><feMergeNode in="g"/><feMergeNode in="m"/></feMerge>',
].join("");

const none = () => false;
const only = (...changes: string[]) => (change: string) => changes.includes(change);
const screen = (scene: Scene, is: (change: string) => boolean, filter?: string) => () => record(width, height, (pen) => scene.draw(pen, is), filter);

/** Every file of the folder /samples/ and how it is made. */
export const drawings: Record<string, () => string> = {
  "tonight-before.svg": screen(tonight, none),
  "tonight-after.svg": screen(tonight, only("stripe", "gull", "buoy", "fish", "fog", "time", "brightness")),
  "example-after.svg": screen(tonight, only(...exampleChanges)),
  "chart-before.svg": screen(chart, none),
  "chart-after.svg": screen(chart, only("islet", "buoy", "whale", "compass", "legend", "house", "wind")),
  "logbook-shifted.svg": screen(logbook, none, shifted),
  ...Object.fromEntries(wall.map(({ file }, index) => [`wall-${file}.svg`, () => record(wallWidth, wallHeight, (pen) => drawSmall(pen, index, true))])),
};
