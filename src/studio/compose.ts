// Lays two pictures on frames of the same size and reads their pixels.
import type { Frames } from "../engine/bench";
import { type Align, type Frame, frameOf, scaleFor, type Size, type Slice } from "../engine/frame";
import type { Band } from "../engine/rows";
import type { Opened } from "./pictures";
import { noMemory } from "./told";

/** More than this is too much for the canvas of a phone. Larger pictures are made smaller, both by the same factor. */
const limits = { pixels: 16_000_000, side: 16_000 };

export type Composed = {
  /** The two pictures on their frames. */
  a: ImageBitmap;
  b: ImageBitmap;
  frame: Frame;
  /** 1, or less when the pictures were too large. */
  scale: number;
  /** The sizes of the two files. */
  sizes: { a: Size; b: Size };
  /** Rows of the frame down to the end of each picture. */
  rows: { a: number; b: number };
  align: Align;
};

/** The page gets a moment between two heavy steps, or it would stand still while large pictures are laid out. */
const breathe = ({ width, height }: Size) => (width * height > 2_500_000 ? new Promise<void>((go) => setTimeout(go)) : undefined);

export async function compose(a: Opened, b: Opened, align: Align, background: string, bands?: readonly Band[]): Promise<{ composed: Composed; frames: Frames }> {
  const scale = scaleFor(a, b, limits.pixels, limits.side);
  const fit = ({ width, height }: Size): Size => ({ width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) });
  const [one, two] = [fit(a), fit(b)];
  const frame = frameOf(one, two, align, bands);
  const lay = (from: Opened, size: Size, slices: readonly Slice[]) => {
    const canvas = document.createElement("canvas");
    canvas.width = frame.width;
    canvas.height = frame.height;
    const c = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
    if (!c) throw noMemory();
    c.fillStyle = background;
    c.fillRect(0, 0, frame.width, frame.height);
    c.imageSmoothingQuality = "high";
    const tall = from.height / size.height;
    for (const { from: top, rows, x, y } of slices) c.drawImage(from.source, 0, top * tall, from.width, rows * tall, x, y, size.width, rows);
    return canvas;
  };
  const read = (canvas: HTMLCanvasElement) => {
    const c = canvas.getContext("2d");
    if (!c) throw noMemory();
    const { data } = c.getImageData(0, 0, frame.width, frame.height);
    // A canvas that is too large for a browser stays empty without a word. A real one is opaque everywhere.
    if (data[3] !== 255) throw noMemory();
    return data;
  };
  const first = lay(a, one, frame.a);
  const pixelsA = read(first);
  await breathe(frame);
  const second = lay(b, two, frame.b);
  const pixelsB = read(second);
  await breathe(frame);
  const frames = { width: frame.width, height: frame.height, a: pixelsA, b: pixelsB };
  const [bitmapA, bitmapB] = await Promise.all([createImageBitmap(first), createImageBitmap(second)]);
  // Their memory is wanted back now, and not when the browser gets round to it.
  for (const canvas of [first, second]) canvas.width = 0;
  const end = (slices: readonly Slice[]) => slices.reduce((low, { y, rows }) => Math.max(low, y + rows), 0);
  return {
    composed: { a: bitmapA, b: bitmapB, frame, scale, sizes: { a: { width: a.width, height: a.height }, b: { width: b.width, height: b.height } }, rows: { a: Math.min(frame.height, end(frame.a)), b: Math.min(frame.height, end(frame.b)) }, align },
    frames,
  };
}
