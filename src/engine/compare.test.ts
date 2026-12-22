import { describe, expect, it } from "vitest";
import { Bench, cargo } from "./bench";
import { clearing, compare, percent, shareOf, usual } from "./compare";
import { cyan, magenta, paint } from "./paint";
import { Sheet } from "./picture.fixture";

const options = { ...usual, join: 4 };

describe("the whole comparison", () => {
  it("numbers the areas and says how large the change is", () => {
    const a = new Sheet(60, 40);
    const b = new Sheet(60, 40).box(4, 4, 6, 5).box(30, 20, 10, 2);
    const { result } = compare(a.data, b.data, 60, 40, options);
    expect(result.areas).toEqual([
      { x: 4, y: 4, w: 6, h: 5, pixels: 30, peak: 100 },
      { x: 30, y: 20, w: 10, h: 2, pixels: 20, peak: 100 },
    ]);
    expect(shareOf(result)).toBeCloseTo((100 * 50) / 2400, 6);
    expect(result.ms).toBeGreaterThanOrEqual(0);
  });
  it("counts nothing when a zone covers everything", () => {
    const { result } = compare(new Sheet(5, 5).data, new Sheet(5, 5).box(0, 0, 5, 5).data, 5, 5, { ...options, zones: [{ x: 0, y: 0, w: 5, h: 5 }] });
    expect(result).toMatchObject({ compared: 0, changed: 0, areas: [], hidden: [25] });
    expect(shareOf(result)).toBe(0);
  });
});

describe("the tolerance that clears the specks of a compressed picture", () => {
  const speck = (steps: number) => [255 - steps, 255 - steps, 255 - steps] as const;
  const a = new Sheet(80, 40);
  const b = new Sheet(80, 40).box(4, 4, 1, 1, speck(20)).box(30, 9, 2, 1, speck(37)).box(60, 20, 9, 9);
  const found = (tolerance: number) => compare(a.data, b.data, 80, 40, { ...options, tolerance }).result;
  it("is as high as the strongest speck, and leaves real changes alone", () => {
    expect(found(5).areas).toHaveLength(3);
    const needed = clearing(found(5).areas, 5);
    expect(needed).toBe(15);
    expect(found(needed ?? 0).areas).toEqual([{ x: 60, y: 20, w: 9, h: 9, pixels: 81, peak: 100 }]);
  });
  it("is not offered when there are none", () => {
    expect(clearing(found(15).areas, 15)).toBeNull();
    expect(clearing([], 5)).toBeNull();
  });
});

describe("percentages", () => {
  it("never round a change away, and never round up to everything", () => {
    expect(percent(1, 1_000_000)).toBe("<0.01%");
    expect(percent(999_999, 1_000_000)).toBe(">99.99%");
    expect(percent(100, 100)).toBe("100.00%");
    expect(percent(0, 100)).toBe("0.00%");
    expect(percent(0, 0)).toBe("0.00%");
    expect(percent(834, 10_000)).toBe("8.34%");
  });
  it("are written the way the language does it", () => {
    expect(percent(834, 10_000, "de").replace(/\s/g, " ")).toBe("8,34 %");
  });
});

describe("painting the result", () => {
  const a = new Sheet(3, 1);
  const b = new Sheet(3, 1).box(1, 0, 1, 1);
  const { map } = compare(a.data, b.data, 3, 1, { ...options, ignoreSoft: false });
  const pixel = (picture: Uint8ClampedArray, x: number) => [...picture.subarray(x * 4, x * 4 + 4)];
  it("shows changes in magenta on a faded picture", () => {
    const picture = paint("difference", a.data, b.data, map);
    expect(pixel(picture, 0)).toEqual([255, 255, 255, 255]);
    expect(pixel(picture, 1)).toEqual([...magenta, 255]);
  });
  it("shows them white on black in the mask", () => {
    const picture = paint("mask", a.data, b.data, map);
    expect([pixel(picture, 0), pixel(picture, 1)]).toEqual([[0, 0, 0, 255], [255, 255, 255, 255]]);
  });
  it("prints the first picture cyan and the second one magenta in the overlay", () => {
    expect(pixel(paint("overlay", a.data, b.data, map), 1)).toEqual([...magenta, 255]);
    expect(pixel(paint("overlay", b.data, a.data, map), 1)).toEqual([...cyan, 255]);
    expect(pixel(paint("overlay", b.data, b.data, map), 1)).toEqual([34, 34, 34, 255]);
  });
});

describe("the bench", () => {
  it("answers questions about the pictures it holds", () => {
    const bench = new Bench();
    expect(() => bench.answer({ kind: "paint", look: "mask" })).toThrow();
    const a = new Sheet(40, 30).box(5, 5, 8, 8);
    const b = new Sheet(40, 30);
    const load = { kind: "load", frames: { width: 40, height: 30, a: a.data, b: b.data } } as const;
    expect(cargo(load)).toHaveLength(2);
    expect(bench.answer(load)).toBeNull();
    const found = bench.answer({ kind: "compare", options, look: "difference" });
    expect(found).toMatchObject({ result: { changed: 64 } });
    expect(cargo(found)).toHaveLength(1);
    expect(bench.answer({ kind: "hint", rowsA: 30, rowsB: 30 })).toEqual({ shift: null, lining: null });
    expect(bench.answer({ kind: "probe", x: 6, y: 6, measure: "eye" })).toMatchObject({ a: [0, 0, 0], b: [255, 255, 255] });
    expect(bench.answer({ kind: "probe", x: 40, y: 6, measure: "eye" })).toBeNull();
  });
});
