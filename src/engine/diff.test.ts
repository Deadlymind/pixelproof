import { describe, expect, it } from "vitest";
import { changed, diff, type DiffOptions, distance, hidden, inside, outside, soft } from "./diff";
import { flatten } from "./flatten";
import { laid, Sheet } from "./picture.fixture";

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
    expect(run(sheet, sheet)).toMatchObject({ changed: 0, soft: 0, faint: 0, clear: 0, covered: 0, compared: 200, peak: 0, peakAt: null, mean: 0 });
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
  });
  it("still knows how many pixels differ within the tolerance, and by how much", () => {
    const a = new Sheet(40, 25, [120, 120, 120]);
    for (const steps of [1, 10]) {
      const found = run(a, new Sheet(40, 25, [120 + steps, 120 + steps, 120 + steps]), { tolerance: 5 });
      expect(found).toMatchObject({ changed: 0, soft: 0, faint: 1000, peakAt: { x: 0, y: 0 } });
      expect(found.faintPeak).toBeCloseTo((steps / 255) * 100, 2);
      expect(found.peak).toBe(found.faintPeak);
    }
    // Once something counts, the strongest change is one that counts.
    const mixed = run(a, new Sheet(40, 25, [130, 130, 130]).box(3, 4, 1, 1, [220, 220, 220]), { tolerance: 5 });
    expect(mixed).toMatchObject({ changed: 1, faint: 999, peakAt: { x: 3, y: 4 } });
    expect(mixed.peak).toBeCloseTo((100 / 255) * 100, 2);
  });
  it("gives every changed pixel its strength, never less than it is", () => {
    const found = run(new Sheet(4, 1), new Sheet(4, 1).box(1, 0, 1, 1).box(2, 0, 1, 1, [230, 230, 230]));
    expect([...found.power]).toEqual([0, 200, Math.ceil((25 / 255) * 200), 0]);
  });
  it("keeps zones out of the count, and says how much each one hides", () => {
    const b = new Sheet(20, 10).box(1, 1, 3, 3).box(10, 5, 2, 2);
    const found = run(new Sheet(20, 10), b, { zones: [{ x: 0, y: 0, w: 6, h: 6 }, { x: 15, y: 0, w: 2, h: 2 }] });
    expect(found.changed).toBe(4);
    expect(found.hidden).toEqual([9, 0]);
    expect(found.compared).toBe(200 - 36 - 4);
    expect(found.map[1 * 20 + 1]).toBe(hidden);
    expect(found.covered).toBe(9);
  });
  it("knows of differences in a zone that would not have counted anyway", () => {
    const found = run(new Sheet(20, 10), new Sheet(20, 10).box(1, 1, 3, 3, [250, 250, 250]), { tolerance: 5, zones: [{ x: 0, y: 0, w: 6, h: 6 }] });
    expect(found).toMatchObject({ changed: 0, faint: 0, hidden: [9], covered: 9 });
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
  it("are what a circle has that moved by a third of a pixel", () => {
    const [a, b] = [new Sheet(160, 120).disc(80, 60, 40), new Sheet(160, 120).disc(80.3, 60, 40)];
    const all = run(a, b, { tolerance: 5 });
    const found = run(a, b, { tolerance: 5, ignoreSoft: true });
    expect(all.changed).toBeGreaterThan(100);
    expect(found).toMatchObject({ changed: 0, soft: all.changed, faint: all.faint });
    // What was left out keeps its strength, and the place where it is strongest.
    expect(found.softPeak).toBeGreaterThan(20);
    expect(found.peak).toBe(found.softPeak);
    expect(found.peakAt).toEqual(all.peakAt);
  });
  // The other picture is even where these come in: nothing about them only smooths an edge.
  const thin: [string, (sheet: Sheet) => Sheet][] = [
    ["a line that slopes by two pixels", (sheet) => sheet.line(0, 40.2, 240, 42.2)],
    ["a diagonal", (sheet) => sheet.line(12, 9, 200, 131)],
    ["a thin circle", (sheet) => sheet.ring(120, 80, 52)],
    ["a thin grey circle", (sheet) => sheet.ring(120, 80, 52, 1, [120, 120, 120])],
    ["a dot", (sheet) => sheet.disc(60, 60, 2.4)],
  ];
  for (const [name, draw] of thin) {
    it(`do not swallow ${name}`, () => {
      const [a, b] = [new Sheet(240, 160), draw(new Sheet(240, 160))];
      const all = run(a, b, { tolerance: 5 }).changed;
      expect(all).toBeGreaterThan(10);
      expect(run(a, b, { tolerance: 5, ignoreSoft: true })).toMatchObject({ changed: all, soft: 0 });
      // It does not matter which of the two pictures has it.
      expect(run(b, a, { tolerance: 5, ignoreSoft: true })).toMatchObject({ changed: all, soft: 0 });
    });
  }
});

describe("transparency", () => {
  it("is not lost on a background of the same colour", () => {
    const { frames } = laid(new Sheet(20, 10), new Sheet(20, 10).hole(2, 2, 5, 4));
    const veil = flatten(frames);
    expect(diff(frames.a, frames.b, 20, 10, strict, veil)).toMatchObject({ changed: 0, clear: 20, covered: 0, peakAt: null });
    expect(diff(frames.a, frames.b, 20, 10, { ...strict, zones: [{ x: 0, y: 0, w: 4, h: 10 }] }, veil)).toMatchObject({ changed: 0, clear: 12, covered: 8 });
  });
  it("counts as a change as soon as the background shows it", () => {
    const { frames } = laid(new Sheet(20, 10), new Sheet(20, 10).hole(2, 2, 5, 4), undefined, 0);
    expect(diff(frames.a, frames.b, 20, 10, strict, flatten(frames))).toMatchObject({ changed: 20, clear: 0 });
  });
  it("is nothing to speak of in two opaque pictures", () => {
    const { frames } = laid(new Sheet(20, 10), new Sheet(20, 10).box(3, 3, 3, 3));
    const before = frames.b.slice();
    expect(flatten(frames)).toBeNull();
    expect(frames.b).toEqual(before);
  });
  it("mixes half a colour with the background", () => {
    const half = new Sheet(1, 1);
    half.data.set([0, 0, 0, 128]);
    const { frames } = laid(half, new Sheet(1, 1));
    expect(flatten(frames)).toEqual(new Uint8Array([1]));
    expect([...frames.a]).toEqual([127, 127, 127, 255]);
  });
});

it("keeps a box inside the picture, on whole pixels", () => {
  expect(inside({ x: -3, y: 2.4, w: 10, h: 3 }, 20, 20)).toEqual({ x: 0, y: 2, w: 7, h: 3 });
  expect(inside({ x: 30, y: 0, w: 5, h: 5 }, 20, 20)).toBeNull();
  expect(inside({ x: 0, y: 0, w: 0, h: 5 }, 20, 20)).toBeNull();
});
