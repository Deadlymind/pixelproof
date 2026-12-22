import { describe, expect, it } from "vitest";
import { changed, diff, type DiffOptions, distance, hidden, inside, outside, soft } from "./diff";
import { Sheet } from "./picture.fixture";

const strict: DiffOptions = { tolerance: 0, measure: "eye", ignoreSoft: false };
const run = (a: Sheet, b: Sheet, options: Partial<DiffOptions> = {}) => diff(a.data, b.data, a.width, a.height, { ...strict, ...options });

describe("the distance between two colours", () => {
  it("is 0 for the same colour and 100 from black to white, in both measures", () => {
    for (const measure of ["eye", "channel"] as const) {
      expect(distance([10, 20, 30], [10, 20, 30], measure)).toBe(0);
      expect(distance([0, 0, 0], [255, 255, 255], measure)).toBeCloseTo(100, 6);
      expect(distance([128, 128, 128], [127, 127, 127], measure)).toBeCloseTo(100 / 255, 4);
    }
  });
  it("counts green more than blue by eye, and the largest channel otherwise", () => {
    expect(distance([0, 200, 0], [0, 255, 0], "eye")).toBeGreaterThan(distance([0, 0, 200], [0, 0, 255], "eye"));
    expect(distance([0, 0, 200], [0, 10, 255], "channel")).toBeCloseTo((55 / 255) * 100, 6);
  });
  it("never exceeds 100", () => {
    expect(distance([255, 255, 0], [0, 0, 255], "eye")).toBeLessThanOrEqual(100);
  });
});

describe("comparing two pictures", () => {
  it("finds nothing in two copies", () => {
    const sheet = new Sheet(20, 10).text(1, 3, 18, 1);
    expect(run(sheet, sheet)).toMatchObject({ changed: 0, soft: 0, compared: 200, peak: 0, peakAt: null, mean: 0 });
  });
  it("counts exactly the changed pixels and marks them", () => {
    const found = run(new Sheet(10, 10), new Sheet(10, 10).box(2, 3, 4, 2));
    expect(found.changed).toBe(8);
    expect([...found.map].filter((kind) => kind === changed)).toHaveLength(8);
    expect(found.map[3 * 10 + 2]).toBe(changed);
    expect(found.map[3 * 10 + 6]).toBe(0);
    expect(found.peak).toBeCloseTo(100, 4);
    expect(found.peakAt).toEqual({ x: 2, y: 3 });
    expect(found.mean).toBeCloseTo(8, 4);
  });
  it("leaves out what is within the tolerance, up to and including the limit", () => {
    const a = new Sheet(4, 1, [100, 100, 100]);
    const b = new Sheet(4, 1, [100, 100, 100]).box(0, 0, 1, 1, [110, 110, 110]).box(1, 0, 1, 1, [120, 120, 120]);
    const share = (steps: number) => (steps / 255) * 100;
    expect(run(a, b, { measure: "channel", tolerance: share(10) }).changed).toBe(1);
    expect(run(a, b, { measure: "channel", tolerance: share(9.9) }).changed).toBe(2);
    expect(run(a, b, { measure: "channel", tolerance: share(20) }).changed).toBe(0);
    expect(run(a, b, { measure: "eye", tolerance: share(15) }).changed).toBe(1);
    // Even below the tolerance the strongest change is known.
    expect(run(a, b, { tolerance: 100 }).peak).toBeCloseTo(share(20), 2);
  });
  it("keeps zones out of the count, and says how much each one hides", () => {
    const b = new Sheet(20, 10).box(1, 1, 3, 3).box(10, 5, 2, 2);
    const found = run(new Sheet(20, 10), b, { zones: [{ x: 0, y: 0, w: 6, h: 6 }, { x: 15, y: 0, w: 2, h: 2 }] });
    expect(found.changed).toBe(4);
    expect(found.hidden).toEqual([9, 0]);
    expect(found.compared).toBe(200 - 36 - 4);
    expect(found.map[1 * 20 + 1]).toBe(hidden);
  });
  it("takes zones that hang over the rim, or lie outside", () => {
    const b = new Sheet(8, 8).box(0, 0, 8, 8);
    const found = run(new Sheet(8, 8), b, { zones: [{ x: -4, y: -4, w: 6, h: 6 }, { x: 40, y: 40, w: 5, h: 5 }] });
    expect(found.changed).toBe(60);
    expect(found.hidden).toEqual([4, 0]);
  });
  it("does not compare what lies outside, and counts added rows as changed", () => {
    const sheet = new Sheet(10, 10);
    const found = run(sheet, new Sheet(10, 10).box(0, 0, 10, 1), { outside: [{ x: 0, y: 0, w: 10, h: 1 }], added: [{ x: 0, y: 8, w: 10, h: 2 }] });
    expect(found.compared).toBe(90);
    expect(found.changed).toBe(20);
    expect(found.map[0]).toBe(outside);
  });
  it("refuses sizes that do not fit and tolerances off the scale", () => {
    const data = new Uint8ClampedArray(16);
    for (const [width, height] of [[0, 4], [2.5, 2], [Number.NaN, 1], [3, 1]]) expect(() => diff(data, data, width, height, strict)).toThrow();
    expect(() => diff(data, new Uint8ClampedArray(12), 2, 2, strict)).toThrow();
    for (const tolerance of [-1, 101, Number.NaN]) expect(() => diff(data, data, 2, 2, { ...strict, tolerance })).toThrow();
  });
});

describe("soft edges", () => {
  // A slanted edge between black and white. The grey pixels on it are smoothing, and they differ slightly.
  const slope = (grey: number) => {
    const sheet = new Sheet(12, 12);
    for (let y = 0; y < 12; y += 1) sheet.box(0, y, y, 1).box(y, y, 1, 1, [grey, grey, grey]);
    return sheet;
  };
  it("are recognised and left out", () => {
    const found = run(slope(90), slope(150), { ignoreSoft: true });
    expect(found.changed).toBe(0);
    expect(found.soft).toBe(12);
    expect(found.map[5 * 12 + 5]).toBe(soft);
    expect(run(slope(90), slope(150)).changed).toBe(12);
  });
  it("do not swallow a real change", () => {
    const found = run(new Sheet(12, 12), new Sheet(12, 12).box(4, 4, 3, 3), { ignoreSoft: true });
    expect(found.changed).toBe(9);
    const dot = run(new Sheet(12, 12), new Sheet(12, 12).box(6, 6, 1, 1), { ignoreSoft: true });
    expect(dot.changed).toBe(1);
  });
});

it("keeps a box inside the picture, on whole pixels", () => {
  expect(inside({ x: -3, y: 2.4, w: 10, h: 3 }, 20, 20)).toEqual({ x: 0, y: 2, w: 7, h: 3 });
  expect(inside({ x: 30, y: 0, w: 5, h: 5 }, 20, 20)).toBeNull();
  expect(inside({ x: 0, y: 0, w: 0, h: 5 }, 20, 20)).toBeNull();
});
