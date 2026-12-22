import { describe, expect, it } from "vitest";
import { compare, usual } from "./compare";
import { scaleFor } from "./frame";
import { Sheet } from "./picture.fixture";
import { onCopy, onFile, spotOnCopy, spotOnFile } from "./ruler";

describe("places in pictures that had to be made smaller", () => {
  const scale = scaleFor({ width: 4000, height: 4500 }, { width: 4000, height: 4500 }, 16_000_000, 16_000);
  const ruler = { scale, width: 4000, height: 4500 };
  it("are the places in the files, to within a pixel", () => {
    expect(scale).toBeCloseTo(0.943, 3);
    // One red pixel at X 2000, Y 175 comes out on one or two pixels of the copy.
    const at = spotOnCopy({ x: 2000, y: 175 }, scale);
    expect(at).toEqual({ x: 1886, y: 165 });
    const [small, red] = [new Sheet(40, 30), new Sheet(40, 30).box(at.x - 1870, at.y - 150, 1, 1, [255, 90, 90])];
    const { result } = compare(small.data, red.data, 40, 30, usual);
    const [area] = result.areas.map((box) => onFile({ ...box, x: box.x + 1870, y: box.y + 150 }, ruler));
    expect(Math.abs(area.x - 2000)).toBeLessThanOrEqual(1);
    expect(Math.abs(area.y - 175)).toBeLessThanOrEqual(1);
    expect(area.w).toBeLessThanOrEqual(2);
    expect(spotOnFile(at, ruler)).toEqual({ x: 2000, y: 175 });
  });
  it("never lie outside of the files", () => {
    const whole = { x: 0, y: 0, w: Math.round(4000 * scale), h: Math.round(4500 * scale) };
    expect(onFile(whole, ruler)).toEqual({ x: 0, y: 0, w: 4000, h: 4500 });
    expect(spotOnFile({ x: whole.w - 1, y: whole.h - 1 }, ruler)).toEqual({ x: 3999, y: 4499 });
  });
  it("come back to the same box from the copy", () => {
    for (const box of [{ x: 3, y: 9, w: 1, h: 1 }, { x: 1234, y: 2345, w: 300, h: 40 }, { x: 3990, y: 4400, w: 10, h: 100 }]) {
      const back = onFile(onCopy(box, scale), ruler);
      expect(Math.abs(back.x - box.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(back.y - box.y)).toBeLessThanOrEqual(1);
      expect(back.x + back.w).toBeGreaterThanOrEqual(box.x + box.w);
      expect(back.y + back.h).toBeGreaterThanOrEqual(box.y + box.h);
    }
  });
  it("are left alone when the pictures were not made smaller", () => {
    const box = { x: 3, y: 4, w: 5, h: 6 };
    const plain = { scale: 1, width: 40, height: 30 };
    expect(onFile(box, plain)).toEqual(box);
    expect(onCopy(box, 1)).toEqual(box);
    expect(spotOnFile({ x: 7, y: 8 }, plain)).toEqual({ x: 7, y: 8 });
  });
});
