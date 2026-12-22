import { describe, expect, it } from "vitest";
import { frameOf, margin, scaleFor, unmoved } from "./frame";

const size = (width: number, height: number) => ({ width, height });

describe("the common frame", () => {
  it("is as large as the larger picture on each side", () => {
    expect(frameOf(size(100, 40), size(80, 60))).toEqual({
      width: 100,
      height: 60,
      a: [{ from: 0, rows: 40, x: 0, y: 0 }],
      b: [{ from: 0, rows: 60, x: 0, y: 0 }],
      added: [],
      outside: [],
    });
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
      { x: 97, y: 0, w: 3, h: 50 },
      { x: 0, y: 0, w: 100, h: 2 },
    ]);
    // A smaller second picture: only the part it used to cover is left out.
    expect(frameOf(size(100, 50), size(60, 50), { ...unmoved, x: 4 }).outside).toEqual([{ x: 0, y: 0, w: 4, h: 50 }]);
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

it("makes both pictures smaller by the same amount", () => {
  expect(scaleFor(size(800, 600), size(800, 700), 1e6, 4000)).toBe(1);
  expect(scaleFor(size(8000, 100), size(10, 10), 1e9, 4000)).toBe(0.5);
  const scale = scaleFor(size(3000, 1000), size(1000, 3000), 1e6, 4000);
  expect((3000 * scale) ** 2).toBeCloseTo(1e6, 3);
});
