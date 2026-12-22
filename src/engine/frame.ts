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
  /** What only one of the two pictures has: more rows, more columns, rows that were put in between. All of it is a change. */
  added: Box[];
  /** Where there is nothing to compare: a move took the counterpart away, or neither picture reaches there. */
  outside: Box[];
};

/** Room that is left before a smaller picture in the middle of the frame. An odd pixel goes behind it. */
export const margin = (frame: number, picture: number, anchor: Align["anchor"]): number => (anchor === "center" ? Math.floor((frame - picture) / 2) : 0);

/** Where a picture lies on a stretch of the frame, from its left to its right rim. Null when it is not there at all. */
type Reach = readonly [from: number, to: number] | null;
const within = (reach: Reach, x: number): boolean => reach !== null && x >= reach[0] && x < reach[1];

/** Sorts one stretch of rows into what only one picture has and what cannot be compared. `before` is where the second picture lay before it was moved. */
function sortRows(frame: Pick<Frame, "width" | "added" | "outside">, y: number, h: number, a: Reach, b: Reach, before: Reach): void {
  if (h < 1) return;
  const cuts = [0, frame.width, ...[a, b, before].flatMap((reach) => reach ?? [])].filter((x) => x >= 0 && x <= frame.width).sort((one, two) => one - two);
  const put = (list: Box[], x: number, w: number) => {
    const last = list.at(-1);
    if (last && last.y === y && last.h === h && last.x + last.w === x) last.w += w;
    else list.push({ x, y, w, h });
    // The same strip as on the rows above only gets taller.
    const [above, now] = list.slice(-2);
    if (now && above.x === now.x && above.w === now.w && above.y + above.h === now.y) {
      list.pop();
      above.h += h;
    }
  };
  cuts.forEach((x, index) => {
    const w = (cuts[index + 1] ?? x) - x;
    const [first, second] = [within(a, x), within(b, x)];
    if (!w || (first && second)) return;
    // What the second picture covered before the move has lost its counterpart and is no change.
    put((first && within(before, x)) || !(first || second) ? frame.outside : frame.added, x, w);
  });
}

export function frameOf(a: Size, b: Size, align: Align = unmoved, bands?: readonly Band[]): Frame {
  const width = Math.max(a.width, b.width);
  const left = { a: margin(width, a.width, align.anchor), b: margin(width, b.width, align.anchor) };
  const [reachA, reachB]: Reach[] = [[left.a, left.a + a.width], [left.b, left.b + b.width]];
  if (align.rows && bands?.length) {
    const frame: Frame = { width, height: 0, a: [], b: [], added: [], outside: [] };
    for (const band of bands) {
      if (band.a !== null) frame.a.push({ from: band.a, rows: band.rows, x: left.a, y: frame.height });
      if (band.b !== null) frame.b.push({ from: band.b, rows: band.rows, x: left.b, y: frame.height });
      sortRows(frame, frame.height, band.rows, band.a === null ? null : reachA, band.b === null ? null : reachB, null);
      frame.height += band.rows;
    }
    return frame;
  }
  const height = Math.max(a.height, b.height);
  const top = { a: margin(height, a.height, align.anchor), b: margin(height, b.height, align.anchor) };
  const frame: Frame = {
    width,
    height,
    a: [{ from: 0, rows: a.height, x: left.a, y: top.a }],
    b: [{ from: 0, rows: b.height, x: left.b + align.x, y: top.b + align.y }],
    added: [],
    outside: [],
  };
  const cuts = [0, height, top.a, top.a + a.height, top.b, top.b + b.height, top.b + align.y, top.b + align.y + b.height].filter((y) => y >= 0 && y <= height).sort((one, two) => one - two);
  cuts.forEach((y, index) => {
    const on = (from: number, rows: number, reach: Reach): Reach => (y >= from && y < from + rows ? reach : null);
    const moved: Reach = [left.b + align.x, left.b + align.x + b.width];
    sortRows(frame, y, (cuts[index + 1] ?? y) - y, on(top.a, a.height, reachA), on(top.b + align.y, b.height, moved), on(top.b, b.height, reachB));
  });
  return frame;
}

/** The parts of the frame that a picture does not reach: around it, and between its rows. */
export function bareOf(frame: Size, slices: readonly Slice[], width: number): Box[] {
  const boxes: Box[] = [];
  const add = (x: number, y: number, w: number, h: number) => {
    if (w > 0 && h > 0) boxes.push({ x, y, w, h });
  };
  let end = 0;
  for (const { x, y, rows } of slices) {
    const from = Math.min(frame.height, Math.max(0, y));
    const to = Math.min(frame.height, Math.max(0, y + rows));
    add(0, end, frame.width, from - end);
    add(0, from, Math.min(x, frame.width), to - from);
    add(Math.max(0, x + width), from, frame.width - Math.max(0, x + width), to - from);
    end = Math.max(end, to);
  }
  add(0, end, frame.width, frame.height - end);
  return boxes;
}

/** Large pictures are made smaller, both by the same amount, or they would no longer fit each other. */
export function scaleFor(a: Size, b: Size, pixels: number, side: number): number {
  const width = Math.max(a.width, b.width);
  const height = Math.max(a.height, b.height);
  return Math.min(1, side / Math.max(width, height), Math.sqrt(pixels / (width * height)));
}
