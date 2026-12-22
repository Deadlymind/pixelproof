import { describe, expect, it } from "vitest";
import { compare, usual } from "./compare";
import type { Box } from "./diff";
import { flatten } from "./flatten";
import { type Align, bareOf, frameOf, margin, scaleFor, type Size, unmoved } from "./frame";
import { laid, Sheet } from "./picture.fixture";

const size = (width: number, height: number) => ({ width, height });

describe("the common frame", () => {
  it("is as large as the larger picture on each side", () => {
    expect(frameOf(size(100, 40), size(80, 60))).toEqual({
      width: 100,
      height: 60,
      a: [{ from: 0, rows: 40, x: 0, y: 0 }],
      b: [{ from: 0, rows: 60, x: 0, y: 0 }],
      // What only one of them has is a change. The corner that neither of them reaches is not.
      added: [
        { x: 80, y: 0, w: 20, h: 40 },
        { x: 0, y: 40, w: 80, h: 20 },
      ],
      outside: [{ x: 80, y: 40, w: 20, h: 20 }],
    });
  });
  it("counts the rows that only one picture has, white or not", () => {
    const { frame, frames } = laid(new Sheet(400, 300), new Sheet(400, 600));
    const { result } = compare(frames.a, frames.b, 400, 600, { ...usual, outside: frame.outside, added: frame.added }, flatten(frames));
    expect(result).toMatchObject({ compared: 240_000, changed: 120_000, soft: 0, faint: 0, areas: [{ x: 0, y: 300, w: 400, h: 300, pixels: 120_000 }] });
  });
  it("centres, with an odd pixel of padding behind the picture", () => {
    expect(margin(12, 7, "center")).toBe(2);
    expect(margin(12, 7, "start")).toBe(0);
    const { a, b } = frameOf(size(10, 10), size(7, 5), { ...unmoved, anchor: "center" });
    expect(a[0]).toMatchObject({ x: 0, y: 0 });
    expect(b[0]).toMatchObject({ x: 1, y: 2 });
  });
  it("leaves out the strips that a move uncovers", () => {
    const moved = frameOf(size(100, 50), size(100, 50), { ...unmoved, x: -3, y: 2 });
    expect(moved.b[0]).toMatchObject({ x: -3, y: 2 });
    expect(moved.outside).toEqual([
      { x: 0, y: 0, w: 100, h: 2 },
      { x: 97, y: 2, w: 3, h: 48 },
    ]);
    expect(moved.added).toEqual([]);
    // A smaller second picture: only the part it used to cover is left out.
    expect(frameOf(size(100, 50), size(60, 50), { ...unmoved, x: 4 })).toMatchObject({ outside: [{ x: 0, y: 0, w: 4, h: 50 }], added: [{ x: 64, y: 0, w: 36, h: 50 }] });
    // A move by more than the whole picture leaves nothing to compare.
    expect(frameOf(size(10, 10), size(10, 10), { ...unmoved, x: 40 }).outside).toEqual([{ x: 0, y: 0, w: 10, h: 10 }]);
  });
  it("opens a gap where rows were added or removed", () => {
    const bands = [
      { a: 0, b: 0, rows: 10 },
      { a: null, b: 10, rows: 4 },
      { a: 10, b: 14, rows: 30 },
      { a: 40, b: null, rows: 2 },
    ];
    const frame = frameOf(size(20, 42), size(20, 44), { ...unmoved, rows: true }, bands);
    expect(frame).toMatchObject({ width: 20, height: 46 });
    expect(frame.a.map(({ from, y }) => [from, y])).toEqual([[0, 0], [10, 14], [40, 44]]);
    expect(frame.b.map(({ from, y }) => [from, y])).toEqual([[0, 0], [10, 10], [14, 14]]);
    expect(frame.added).toEqual([
      { x: 0, y: 10, w: 20, h: 4 },
      { x: 0, y: 44, w: 20, h: 2 },
    ]);
  });
});

describe("every pixel of the frame", () => {
  const on = ({ x, y, w, h }: Box, column: number, line: number) => column >= x && column < x + w && line >= y && line < y + h;
  const cases: [string, Size, Size, Align][] = [
    ["sizes that differ both ways", size(9, 4), size(6, 7), unmoved],
    ["centred", size(9, 4), size(6, 7), { ...unmoved, anchor: "center" }],
    ["moved", size(9, 6), size(9, 6), { ...unmoved, x: 2, y: -1 }],
    ["a small picture moved within a large one", size(12, 9), size(5, 4), { ...unmoved, x: 3, y: 2 }],
    ["a large picture moved over a small one", size(5, 4), size(12, 9), { ...unmoved, x: -3, y: 2 }],
    ["centred and moved", size(5, 9), size(12, 4), { x: 1, y: -1, anchor: "center", rows: false }],
    ["moved out of sight", size(5, 4), size(5, 4), { ...unmoved, x: 30, y: -30 }],
  ];
  for (const [name, a, b, align] of cases) {
    it(`is compared, changed or outside: ${name}`, () => {
      const frame = frameOf(a, b, align);
      const [first] = frame.a;
      const [second] = frame.b;
      for (let y = 0; y < frame.height; y += 1) {
        for (let x = 0; x < frame.width; x += 1) {
          const inA = on({ x: first.x, y: first.y, w: a.width, h: a.height }, x, y);
          const inB = on({ x: second.x, y: second.y, w: b.width, h: b.height }, x, y);
          const lost = inA && !inB && on({ x: second.x - align.x, y: second.y - align.y, w: b.width, h: b.height }, x, y);
          const wanted = inA && inB ? "compared" : lost || !(inA || inB) ? "outside" : "changed";
          const [added, outside] = [frame.added, frame.outside].map((list) => list.filter((box) => on(box, x, y)).length);
          expect([x, y, added, outside]).toEqual([x, y, wanted === "changed" ? 1 : 0, wanted === "outside" ? 1 : 0]);
        }
      }
      // The checkerboard lies exactly where a picture does not.
      const bare = bareOf(frame, frame.b, b.width);
      for (let y = 0; y < frame.height; y += 1) {
        for (let x = 0; x < frame.width; x += 1) expect([x, y, bare.filter((box) => on(box, x, y)).length]).toEqual([x, y, on({ x: second.x, y: second.y, w: b.width, h: b.height }, x, y) ? 0 : 1]);
      }
    });
  }
  it("is bare between two pieces of a picture", () => {
    expect(bareOf(size(10, 12), [{ from: 0, rows: 3, x: 0, y: 0 }, { from: 3, rows: 5, x: 0, y: 7 }], 8)).toEqual([
      { x: 8, y: 0, w: 2, h: 3 },
      { x: 0, y: 3, w: 10, h: 4 },
      { x: 8, y: 7, w: 2, h: 5 },
    ]);
  });
});

it("makes both pictures smaller by the same amount", () => {
  expect(scaleFor(size(800, 600), size(800, 700), 1e6, 4000)).toBe(1);
  expect(scaleFor(size(8000, 100), size(10, 10), 1e9, 4000)).toBe(0.5);
  const scale = scaleFor(size(3000, 1000), size(1000, 3000), 1e6, 4000);
  expect((3000 * scale) ** 2).toBeCloseTo(1e6, 3);
});
