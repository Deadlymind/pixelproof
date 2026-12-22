// Decides where the two pictures lie on their common frame.
import type { Box } from "./diff";
import type { Band } from "./rows";

export type Size = { width: number; height: number };
export type Align = {
  /** Where pictures of different sizes meet. */
  anchor: "start" | "center";
  /** How far the second picture is moved from there. */
  x: number;
  y: number;
  /** Rows that were added or removed leave a gap on the other side. */
  rows: boolean;
};
export const unmoved: Align = { anchor: "start", x: 0, y: 0, rows: false };

/** A part of a picture and where it goes: rows `from` to `from + rows`, drawn at x and y. */
export type Slice = { from: number; rows: number; x: number; y: number };
export type Frame = Size & {
  a: Slice[];
  b: Slice[];
  /** Rows that exist in one picture only. */
  added: Box[];
  /** Strips that a move left without a counterpart. */
  outside: Box[];
};

/** Room that is left before a smaller picture in the middle of the frame. An odd pixel goes behind it. */
export const margin = (frame: number, picture: number, anchor: Align["anchor"]): number => (anchor === "center" ? Math.floor((frame - picture) / 2) : 0);

export function frameOf(a: Size, b: Size, align: Align = unmoved, bands?: readonly Band[]): Frame {
  const width = Math.max(a.width, b.width);
  if (align.rows && bands?.length) {
    const frame: Frame = { width, height: 0, a: [], b: [], added: [], outside: [] };
    for (const band of bands) {
      if (band.a !== null) frame.a.push({ from: band.a, rows: band.rows, x: margin(width, a.width, align.anchor), y: frame.height });
      if (band.b !== null) frame.b.push({ from: band.b, rows: band.rows, x: margin(width, b.width, align.anchor), y: frame.height });
      if (band.a === null || band.b === null) frame.added.push({ x: 0, y: frame.height, w: width, h: band.rows });
      frame.height += band.rows;
    }
    return frame;
  }
  const height = Math.max(a.height, b.height);
  const home = { x: margin(width, b.width, align.anchor), y: margin(height, b.height, align.anchor) };
  const first: Box = { x: margin(width, a.width, align.anchor), y: margin(height, a.height, align.anchor), w: a.width, h: a.height };
  const outside: Box[] = [];
  // What the second picture covered before the move and does not cover any more. The first picture is still there, but there is nothing to compare it with.
  const add = (box: Box) => {
    const x = Math.max(box.x, first.x);
    const y = Math.max(box.y, first.y);
    const w = Math.min(box.x + box.w, first.x + first.w) - x;
    const h = Math.min(box.y + box.h, first.y + first.h) - y;
    if (w > 0 && h > 0) outside.push({ x, y, w, h });
  };
  const wide = Math.min(Math.abs(align.x), b.width);
  const tall = Math.min(Math.abs(align.y), b.height);
  if (wide) add({ x: align.x > 0 ? home.x : home.x + b.width - wide, y: home.y, w: wide, h: b.height });
  if (tall) add({ x: home.x, y: align.y > 0 ? home.y : home.y + b.height - tall, w: b.width, h: tall });
  return {
    width,
    height,
    a: [{ from: 0, rows: a.height, x: first.x, y: first.y }],
    b: [{ from: 0, rows: b.height, x: home.x + align.x, y: home.y + align.y }],
    added: [],
    outside,
  };
}

/** Large pictures are made smaller, both by the same amount, or they would no longer fit each other. */
export function scaleFor(a: Size, b: Size, pixels: number, side: number): number {
  const width = Math.max(a.width, b.width);
  const height = Math.max(a.height, b.height);
  return Math.min(1, side / Math.max(width, height), Math.sqrt(pixels / (width * height)));
}
