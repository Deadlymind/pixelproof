import { test, expect } from "vitest";
import { compare } from "./compare";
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
