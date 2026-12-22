import { describe, expect, it } from "vitest";
import { Sheet } from "./picture.fixture";
import { lineUp, printsOf, worthwhile } from "./rows";

const prints = (sheet: Sheet) => printsOf(sheet.data, sheet.width, sheet.height);
const list = (...numbers: number[]) => Float64Array.from(numbers);

describe("lining up rows", () => {
  it("gives equal rows equal prints", () => {
    const sheet = new Sheet(30, 6).box(0, 2, 30, 2);
    const [one, two, three, four] = prints(sheet);
    expect(one).toBe(two);
    expect(three).toBe(four);
    expect(one).not.toBe(three);
  });
  it("leaves equal pictures in one piece", () => {
    expect(lineUp(list(1, 2, 3), list(1, 2, 3))).toEqual({ bands: [{ a: 0, b: 0, rows: 3 }], before: 3, after: 3, added: 0, removed: 0 });
  });
  it("finds added and removed rows", () => {
    expect(lineUp(list(1, 2, 3, 4), list(1, 2, 8, 9, 3, 4)).bands).toEqual([
      { a: 0, b: 0, rows: 2 },
      { a: null, b: 2, rows: 2 },
      { a: 2, b: 4, rows: 2 },
    ]);
    expect(lineUp(list(1, 7, 7, 2, 3), list(1, 2, 3))).toMatchObject({ added: 0, removed: 2, after: 3 });
  });
  it("pairs rows that changed in place", () => {
    expect(lineUp(list(1, 5, 5, 4), list(1, 6, 6, 4)).bands).toEqual([{ a: 0, b: 0, rows: 4 }]);
  });
  it("covers every row of both pictures exactly once, whatever they are", () => {
    let state = 11;
    const random = (top: number) => {
      state = (state * 48271) % 2147483647;
      return state % top;
    };
    for (let round = 0; round < 200; round += 1) {
      const a = Float64Array.from({ length: 1 + random(40) }, () => random(12));
      const b = Float64Array.from({ length: 1 + random(40) }, () => random(12));
      const { bands, after } = lineUp(a, b);
      for (const [side, prints] of [["a", a], ["b", b]] as const) {
        let next = 0;
        for (const band of bands) {
          if (band[side] === null) continue;
          expect(band[side]).toBe(next);
          next += band.rows;
        }
        expect(next).toBe(prints.length);
      }
      let equal = 0;
      for (const band of bands) for (let row = 0; row < band.rows; row += 1) if (band.a !== null && band.b !== null && a[band.a + row] === b[band.b + row]) equal += 1;
      expect(equal).toBe(after);
    }
  });
  it("is offered for a banner that pushed the page down, and not for a repaint", () => {
    const page = new Sheet(300, 400).text(10, 20, 270, 28);
    const pushed = new Sheet(300, 400).box(0, 0, 300, 40, [250, 200, 0]);
    pushed.data.set(page.data.subarray(0, 300 * 360 * 4), 300 * 40 * 4);
    const lining = lineUp(prints(page), prints(pushed));
    expect(lining).toMatchObject({ added: 40, removed: 40 });
    expect(worthwhile(lining)).toBe(true);
    expect(worthwhile(lineUp(prints(page), prints(new Sheet(300, 400).text(10, 20, 270, 28, 77))))).toBe(false);
    expect(worthwhile(lineUp(prints(page), prints(page)))).toBe(false);
  });
});
