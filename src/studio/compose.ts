// Lays two pictures on frames of the same size and reads their pixels.
import type { Frames } from "../engine/bench";
import { type Align, bareOf, type Frame, frameOf, scaleFor, type Size, type Slice } from "../engine/frame";
import type { Ruler } from "../engine/ruler";
import type { Band } from "../engine/rows";
import type { Opened } from "./pictures";
import { noMemory } from "./told";
import type { Settings } from "./work";

/** More than this is too much for the canvas of a phone. Larger pictures are made smaller, both by the same factor. */
const limits = { pixels: 16_000_000, side: 16_000 };

export type Composed = {
  /** The two pictures on their frames. */
  a: ImageBitmap;
  b: ImageBitmap;
  /** In pixels of the copies that were compared. */
  frame: Frame;
  /** From there to the pixels of the files. Everything that people read and type is in those. */
  ruler: Ruler;
  /** The sizes of the two files. */
  sizes: { a: Size; b: Size };
  /** Rows of the frame down to the end of each picture. */
  rows: { a: number; b: number };
  /** In pixels of the files. */
  align: Align;
  /** Added and removed rows, in pixels of the files, when they are lined up. */
  lined: { added: number; removed: number } | null;
};
/** How two pictures were laid on each other, without their pixels. */
export type Laying = Pick<Composed, "frame" | "ruler" | "sizes" | "align" | "lined">;

/** The page gets a moment between two heavy steps, or it would stand still while large pictures are laid out. */
const breathe = ({ width, height }: Size) => (width * height > 2_500_000 ? new Promise<void>((go) => setTimeout(go)) : undefined);

function canvasFor({ width, height }: Size): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d", { willReadFrequently: true });
  if (!c) throw noMemory();
  c.imageSmoothingQuality = "high";
  return [canvas, c];
}

/** A fine checkerboard wherever a picture does not reach, so that nobody takes the filling for a part of it. */
function checker(c: CanvasRenderingContext2D, frame: Size, slices: readonly Slice[], width: number): void {
  const boxes = bareOf(frame, slices, width);
  if (!boxes.length) return;
  const side = Math.max(6, Math.round(frame.width / 200));
  const [tile, on] = canvasFor({ width: side * 2, height: side * 2 });
  on.fillStyle = "#ffffff";
  on.fillRect(0, 0, side * 2, side * 2);
  on.fillStyle = "#ccd2db";
  on.fillRect(0, 0, side, side);
  on.fillRect(side, side, side, side);
  c.fillStyle = c.createPattern(tile, "repeat") ?? "#ccd2db";
  for (const { x, y, w, h } of boxes) c.fillRect(x, y, w, h);
}

export async function compose(a: Opened, b: Opened, align: Align, background: Settings["background"], bands?: readonly Band[]): Promise<{ composed: Composed; frames: Frames }> {
  const scale = scaleFor(a, b, limits.pixels, limits.side);
  const fit = ({ width, height }: Size): Size => ({ width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) });
  const [one, two] = [fit(a), fit(b)];
  const frame = frameOf(one, two, { ...align, x: Math.round(align.x * scale), y: Math.round(align.y * scale) }, bands);
  /** The pixels as they are in the file, transparent ones too, and the picture as it is shown. */
  const lay = (from: Opened, size: Size, slices: readonly Slice[]) => {
    const [canvas, c] = canvasFor(frame);
    const tall = from.height / size.height;
    for (const { from: top, rows, x, y } of slices) c.drawImage(from.source, 0, top * tall, from.width, rows * tall, x, y, size.width, rows);
    const { data } = c.getImageData(0, 0, frame.width, frame.height);
    c.globalCompositeOperation = "destination-over";
    c.fillStyle = background;
    c.fillRect(0, 0, frame.width, frame.height);
    c.globalCompositeOperation = "source-over";
    // A canvas that is too large for a browser stays empty without a word. On a real one the background is there now.
    if (c.getImageData(0, 0, 1, 1).data[3] !== 255) throw noMemory();
    checker(c, frame, slices, size.width);
    return { canvas, data };
  };
  const first = lay(a, one, frame.a);
  await breathe(frame);
  const second = lay(b, two, frame.b);
  await breathe(frame);
  const frames = { width: frame.width, height: frame.height, a: first.data, b: second.data, ground: background === "black" ? 0 : 255 };
  const [bitmapA, bitmapB] = await Promise.all([createImageBitmap(first.canvas), createImageBitmap(second.canvas)]);
  // Their memory is wanted back now, and not when the browser gets round to it.
  for (const { canvas } of [first, second]) canvas.width = 0;
  const end = (slices: readonly Slice[]) => slices.reduce((low, { y, rows }) => Math.max(low, y + rows), 0);
  const only = (side: "a" | "b") => Math.round((bands ?? []).reduce((sum, band) => (band[side === "a" ? "b" : "a"] === null ? sum + band.rows : sum), 0) / scale);
  return {
    composed: {
      a: bitmapA,
      b: bitmapB,
      frame,
      ruler: { scale, width: Math.max(a.width, b.width), height: align.rows ? Math.round(frame.height / scale) : Math.max(a.height, b.height) },
      sizes: { a: { width: a.width, height: a.height }, b: { width: b.width, height: b.height } },
      rows: { a: Math.min(frame.height, end(frame.a)), b: Math.min(frame.height, end(frame.b)) },
      align,
      lined: align.rows && bands ? { added: only("b"), removed: only("a") } : null,
    },
    frames,
  };
}

/**
 * Two large pictures can look alike as smaller copies and still differ. Counts
 * the pixels that do at full size, a strip at a time.
 */
export async function differInFull(a: Opened, b: Opened): Promise<number> {
  const { width, height } = a;
  if (width !== b.width || height !== b.height) return Math.abs(width * height - b.width * b.height);
  const tall = Math.max(1, Math.min(height, Math.floor(4_000_000 / width)));
  const [canvas, c] = canvasFor({ width, height: tall });
  const strip = (from: Opened, top: number, rows: number) => {
    c.clearRect(0, 0, width, tall);
    c.drawImage(from.source, 0, top, width, rows, 0, 0, width, rows);
    return new Uint32Array(c.getImageData(0, 0, width, rows).data.buffer);
  };
  let differ = 0;
  for (let top = 0; top < height; top += tall) {
    const rows = Math.min(tall, height - top);
    const [one, two] = [strip(a, top, rows), strip(b, top, rows)];
    for (let at = 0; at < one.length; at += 1) if (one[at] !== two[at]) differ += 1;
    await breathe({ width, height: rows });
  }
  canvas.width = 0;
  return differ;
}
