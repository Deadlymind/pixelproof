// Draws the stage: the two fields, the pair on top of them, and the marks.
import type { Area } from "../engine/areas";
import type { Box } from "../engine/diff";
import type { Size } from "../engine/frame";
import type { Camera, Point } from "./camera";
import { tagSpot } from "./framing";
import { drawView, type Layers, type View } from "./views";

const magenta = "#d6006c";
const yellow = "#ffd400";
const ink = "#15151a";

export type Fields = { before: string; after: string; night: string; type: string };
type Sight = {
  room: Size;
  ratio: number;
  camera: Camera;
  view: View;
  /** From 0 to 1, for Split and Blend. */
  share: number;
  layers: Layers;
  fields: Fields;
  areas: readonly Area[];
  /** The area that was chosen, as a place in the list, or -1. */
  chosen: number;
  spot: Point | null;
};

/** Where the edge of Split is, in the window. */
export const edgeOf = ({ x, zoom }: Camera, width: number, share: number): number => x + Math.round(width * share) * zoom;

export function drawStage(c: CanvasRenderingContext2D, sight: Sight): void {
  const { room, ratio, camera, view, share, layers, fields, areas, chosen, spot } = sight;
  const { zoom } = camera;
  // On whole pixels of the screen, or every edge would be blurred.
  const x = Math.round(camera.x * ratio) / ratio;
  const y = Math.round(camera.y * ratio) / ratio;
  const here = { zoom, x, y };
  const edge = edgeOf(here, layers.width, share);

  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  const field = (colour: string, from: number, to: number) => {
    c.fillStyle = colour;
    c.fillRect(from, 0, to - from, room.height);
  };
  if (view === "split") {
    field(fields.before, 0, edge);
    field(fields.after, edge, room.width);
  } else if (view === "blend") {
    field(fields.before, 0, room.width);
    c.globalAlpha = share;
    field(fields.after, 0, room.width);
    c.globalAlpha = 1;
  } else field(fields.night, 0, room.width);

  c.save();
  c.translate(x, y);
  c.scale(zoom, zoom);
  const real = zoom * ratio;
  c.imageSmoothingEnabled = real < 2 && !Number.isInteger(real);
  c.imageSmoothingQuality = "high";
  drawView(c, view, layers, share);
  c.restore();

  if (zoom >= 12) grid(c, here, layers, room);
  if (view === "split") {
    const main = areas[chosen];
    line(c, edge, handleAt(edge, y, y + layers.height * zoom, room, main ? { x: x + main.x * zoom, y: y + main.y * zoom, w: main.w * zoom, h: main.h * zoom } : null), room);
  }
  mark(c, sight, here);
  if (spot) reticle(c, spot, here);
}

/** The pixels of the picture as squares, once they are large enough. */
function grid(c: CanvasRenderingContext2D, { zoom, x, y }: Camera, { width, height }: Size, room: Size): void {
  c.fillStyle = "rgb(21 21 26 / .13)";
  const span = (at: number, side: number, window: number) => [Math.max(0, Math.floor(-at / zoom)), Math.min(side, Math.ceil((window - at) / zoom))];
  const [left, right] = span(x, width, room.width);
  const [top, bottom] = span(y, height, room.height);
  for (let column = left; column <= right; column += 1) c.fillRect(x + column * zoom, y + top * zoom, 1, (bottom - top) * zoom);
  for (let row = top; row <= bottom; row += 1) c.fillRect(x + left * zoom, y + row * zoom, (right - left) * zoom, 1);
}

/**
 * How far down the handle sits on the edge: in the middle of what can be seen of
 * the picture, unless it would lie on the chosen area and its number.
 */
export function handleAt(edge: number, top: number, bottom: number, room: Size, main: Box | null): number {
  const middle = (Math.max(0, top) + Math.min(room.height, bottom)) / 2;
  const [side, air] = [24, 46];
  if (!main || edge < main.x - side || edge > main.x + main.w + side || middle < main.y - air || middle > main.y + main.h + air) return middle;
  if (main.y + main.h + air <= room.height - side) return main.y + main.h + air;
  return main.y - air >= side ? main.y - air : room.height - side;
}

/** The edge between before and after, with the round handle on it. */
function line(c: CanvasRenderingContext2D, x: number, y: number, room: Size): void {
  c.fillStyle = "#007fa8";
  c.fillRect(x - 6.5, 0, 5, room.height);
  c.fillStyle = magenta;
  c.fillRect(x + 1.5, 0, 5, room.height);
  c.fillStyle = ink;
  c.fillRect(x - 1.5, 0, 3, room.height);
  c.beginPath();
  c.arc(x, y, 18, 0, Math.PI * 2);
  c.fillStyle = yellow;
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = ink;
  c.stroke();
  c.fillStyle = ink;
  for (const side of [-1, 1]) {
    c.beginPath();
    c.moveTo(x + side * 11, y);
    c.lineTo(x + side * 4.5, y - 5);
    c.lineTo(x + side * 4.5, y + 5);
    c.fill();
  }
}

/** A square frame and a number for every area. Numbers that find no room are left out until there is some. */
function mark(c: CanvasRenderingContext2D, { areas, chosen, room, fields }: Pick<Sight, "areas" | "chosen" | "room" | "fields">, camera: Camera): void {
  const placed: Box[] = [];
  const height = 21;
  c.font = `750 13px ${fields.type}`;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.lineJoin = "miter";
  const frame = ({ x, y, w, h }: Box, air: number): Box => ({ x: camera.x + x * camera.zoom - air, y: camera.y + y * camera.zoom - air, w: w * camera.zoom + 2 * air, h: h * camera.zoom + 2 * air });
  const outline = ({ x, y, w, h }: Box, colour: string, width: number) => {
    c.strokeStyle = colour;
    c.lineWidth = width;
    c.strokeRect(x, y, w, h);
  };
  const tag = (box: Box, index: number, on: boolean) => {
    const text = String(index + 1);
    const w = Math.max(height, c.measureText(text).width + 11);
    const air = { x: box.x - 1, y: box.y - 1, w: box.w + 2, h: box.h + 2 };
    // The chosen one always has its number, if need be inside of a frame that is larger than the window.
    const spot = tagSpot(air, { width: w, height }, room, placed) ?? (on ? { x: Math.min(Math.max(2, air.x), room.width - w - 2), y: Math.min(Math.max(2, air.y), room.height - height - 2), w, h: height } : null);
    if (!spot) return;
    placed.push(spot);
    c.fillStyle = on ? yellow : magenta;
    c.fillRect(spot.x, spot.y, spot.w, spot.h);
    if (on) outline({ x: spot.x + 1, y: spot.y + 1, w: spot.w - 2, h: spot.h - 2 }, ink, 2);
    c.fillStyle = on ? ink : "#ffffff";
    c.fillText(text, spot.x + spot.w / 2, spot.y + 15);
  };
  const seen = (box: Box) => box.x < room.width && box.y < room.height && box.x + box.w > 0 && box.y + box.h > 0;

  const main = areas[chosen];
  if (main) {
    const box = frame(main, 6);
    outline(box, ink, 7);
    outline(box, yellow, 3.5);
    tag({ ...box, x: box.x - 3, y: box.y - 3, w: box.w + 6, h: box.h + 6 }, chosen, true);
  }
  areas.forEach((area, index) => {
    if (index === chosen) return;
    const box = frame(area, 4);
    if (!seen(box)) return;
    outline(box, "rgb(255 255 255 / .85)", 4.5);
    outline(box, magenta, 2);
    tag(box, index, false);
  });
}

/** Stripes over a zone that does not count, and a word that says so. */
function hatch(c: CanvasRenderingContext2D, { x, y, w, h }: Box, word: string, room: Size, type: string): void {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  for (const [colour, shift] of [["rgb(255 255 255 / .6)", 3] as const, ["rgb(21 21 26 / .55)", 0] as const]) {
    c.strokeStyle = colour;
    c.lineWidth = 2;
    c.beginPath();
    for (let at = x - h + shift; at < x + w; at += 8) {
      c.moveTo(at, y + h);
      c.lineTo(at + h, y);
    }
    c.stroke();
  }
  c.restore();
  c.strokeStyle = ink;
  c.lineWidth = 1.5;
  c.strokeRect(x, y, w, h);
  c.font = `650 12px ${type}`;
  const wide = c.measureText(word).width + 12;
  const left = Math.max(0, Math.min(x, room.width - wide));
  const top = y + h + 19 > room.height ? y - 19 : y + h;
  c.fillStyle = ink;
  c.fillRect(left, top, wide, 19);
  c.fillStyle = "#ffffff";
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.fillText(word, left + wide / 2, top + 13.5);
}

/** The picture as it goes into a file: without the fields around it, and without a handle on the edge. */
export function drawPlain(c: CanvasRenderingContext2D, { view, share, layers, fields, areas, zones, ignored }: Pick<Sight, "view" | "share" | "layers" | "fields" | "areas"> & { zones: readonly Box[]; ignored: string }): void {
  // Marks grow with the picture, or they would be tiny on a large one.
  const k = Math.max(1, layers.width / 1280);
  c.save();
  drawView(c, view, layers, share);
  c.scale(k, k);
  if (view === "split" && share > 0 && share < 1) {
    const edge = Math.round(layers.width * share) / k;
    for (const [colour, from, width] of [["#007fa8", -4.5, 3] as const, [magenta, 1.5, 3] as const, [ink, -1.5, 3] as const]) {
      c.fillStyle = colour;
      c.fillRect(edge + from, 0, width, layers.height / k);
    }
  }
  const room = { width: layers.width / k, height: layers.height / k };
  for (const { x, y, w, h } of zones) hatch(c, { x: x / k, y: y / k, w: w / k, h: h / k }, ignored, room, fields.type);
  mark(c, { areas, chosen: -1, room, fields }, { zoom: 1 / k, x: 0, y: 0 });
  c.restore();
}

function reticle(c: CanvasRenderingContext2D, spot: Point, { zoom, x, y }: Camera): void {
  const side = Math.max(zoom, 9);
  const left = x + (spot.x + 0.5) * zoom - side / 2;
  const top = y + (spot.y + 0.5) * zoom - side / 2;
  c.lineWidth = 6;
  c.strokeStyle = ink;
  c.strokeRect(left - 1.5, top - 1.5, side + 3, side + 3);
  c.lineWidth = 3;
  c.strokeStyle = yellow;
  c.strokeRect(left - 1.5, top - 1.5, side + 3, side + 3);
}
