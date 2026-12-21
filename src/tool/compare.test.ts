import { test, expect } from "vitest";
import { compare, percent, offset } from "./compare";
test("exact threshold and tight bounds", () => {
  const a = new Uint8ClampedArray(24),
    b = a.slice();
  b[5] = 20;
  b[20] = 21;
  expect(compare(a, b, 3, 20)).toMatchObject({ count: 1, box: [2, 1, 1, 1] });
  expect(compare(a, b, 3, 19)).toMatchObject({ count: 2, box: [1, 0, 2, 2] });
  expect(compare(a, b, 3, 21).box).toBeNull();
});
test("mismatched buffers are rejected", () =>
  expect(() =>
    compare(new Uint8ClampedArray(4), new Uint8ClampedArray(8), 1, 0),
  ).toThrow());
test("peak and mean include differences below threshold, using the largest channel per pixel", () => {
  const a = new Uint8ClampedArray(16),
    b = a.slice();
  b[0] = 4;
  b[1] = 6;
  b[6] = 2;
  b[8] = 12;
  b[14] = 12;
  const hidden = compare(a, b, 2, 12);
  expect(hidden).toMatchObject({
    count: 0,
    box: null,
    mean: 8,
    peak: 12,
    peakAt: { x: 0, y: 1 },
  });
  const mask = compare(b, a, 2, 6, true);
  expect(mask).toMatchObject({
    count: 2,
    box: [0, 1, 2, 1],
    mean: 8,
    peak: 12,
  });
  expect(Array.from(mask.pixels)).toEqual([
    0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255, 255, 255, 255, 255, 255,
  ]);
});
test("near-zero and near-full counts cannot round to identical or fully changed", () => {
  expect(percent(1, 1000000)).toBe("<0.01%");
  expect(percent(999999, 1000000)).toBe(">99.99%");
  expect(percent(100, 100)).toBe("100.00%");
  expect(percent(0, 100)).toBe("0.00%");
});
test("center keeps odd padding pixel aligned", () => {
  expect(offset(12, 7, true)).toBe(2);
  expect(offset(12, 7, false)).toBe(0);
});
test("invalid dimensions and thresholds are rejected", () => {
  const a = new Uint8ClampedArray(12);
  for (const w of [NaN, 0, 1.5, 2]) expect(() => compare(a, a, w, 0)).toThrow();
  for (const t of [-1, 0.5, 256, NaN])
    expect(() => compare(a, a, 1, t)).toThrow();
});
