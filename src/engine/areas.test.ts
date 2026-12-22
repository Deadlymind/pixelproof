import { describe, expect, it } from "vitest";
import { areasOf, distanceTo, hit, inReadingOrder } from "./areas";
import { changed } from "./diff";

/** A map from a drawing: # is a changed pixel. */
const drawn = (...rows: string[]) => ({ map: Uint8Array.from(rows.join(""), (sign) => (sign === "#" ? changed : 0)), width: rows[0].length, height: rows.length });
/** Every changed pixel is as strong as it can be. */
const full = (map: Uint8Array) => map.map((kind) => (kind === changed ? 200 : 0));
const find = (join: number, ...rows: string[]) => {
  const { map, width, height } = drawn(...rows);
  return areasOf(map, width, height, join, full(map)).list;
};

describe("changed areas", () => {
  it("puts neighbours together, also across a corner", () => {
    expect(find(1, "#....", ".#...", "....#")).toEqual([
      { x: 0, y: 0, w: 2, h: 2, pixels: 2, peak: 100 },
      { x: 4, y: 2, w: 1, h: 1, pixels: 1, peak: 100 },
    ]);
  });
  it("joins what lies close enough, in every direction", () => {
    expect(find(2, "#.#..", ".....", "....#")).toHaveLength(1);
    expect(find(1, "#.#..", ".....", "....#")).toHaveLength(3);
    expect(find(3, "#....", ".....", ".....", "...#.")).toHaveLength(1);
    expect(find(2, "#....", ".....", ".....", "...#.")).toHaveLength(2);
  });
  it("unites branches that only meet further down", () => {
    expect(find(1, "#...#", "#...#", "#####")).toEqual([{ x: 0, y: 0, w: 5, h: 3, pixels: 9, peak: 100 }]);
    expect(find(1, "#.#.#", "#.#.#", ".#.#.")).toEqual([{ x: 0, y: 0, w: 5, h: 3, pixels: 8, peak: 100 }]);
  });
  it("numbers them the way a page is read", () => {
    expect(find(1, "....#", "#...#", "#....", ".....", "..#..").map(({ x, y }) => [x, y])).toEqual([
      [0, 1],
      [4, 0],
      [2, 4],
    ]);
  });
  it("keeps the largest when there are too many, and counts the rest", () => {
    const { map, width, height } = drawn("##..#..#..##");
    const found = areasOf(map, width, height, 1, full(map), 2);
    expect(found.list.map((area) => area.x)).toEqual([0, 10]);
    expect(found.more).toBe(2);
  });
  it("finds nothing in an even map, and one area in a full one", () => {
    expect(areasOf(new Uint8Array(100), 10, 10, 4, new Uint8Array(100))).toEqual({ list: [], more: 0 });
    expect(areasOf(new Uint8Array(100).fill(changed), 10, 10, 4, new Uint8Array(100).fill(29)).list).toEqual([{ x: 0, y: 0, w: 10, h: 10, pixels: 100, peak: 14.5 }]);
  });
  it("agrees with a slow and simple search on random maps", () => {
    let state = 5;
    const random = () => {
      state = (state * 48271) % 2147483647;
      return state / 2147483647;
    };
    for (let round = 0; round < 60; round += 1) {
      const width = 5 + Math.floor(random() * 24);
      const height = 5 + Math.floor(random() * 24);
      const join = 1 + Math.floor(random() * 4);
      const map = Uint8Array.from({ length: width * height }, () => (random() < 0.06 ? changed : 0));
      const spots = [...map.keys()].filter((at) => map[at] === changed);
      const seen = new Set<number>();
      let groups = 0;
      for (const spot of spots) {
        if (seen.has(spot)) continue;
        groups += 1;
        const open = [spot];
        seen.add(spot);
        while (open.length) {
          const at = open.pop() as number;
          for (const other of spots) {
            if (!seen.has(other) && Math.abs((other % width) - (at % width)) <= join && Math.abs(Math.floor(other / width) - Math.floor(at / width)) <= join) {
              seen.add(other);
              open.push(other);
            }
          }
        }
      }
      const { list } = areasOf(map, width, height, join, full(map));
      expect(list.reduce((sum, area) => sum + area.pixels, 0)).toBe(spots.length);
      expect(list).toHaveLength(groups);
    }
  });
});

it("keeps boxes on one line together although their tops differ", () => {
  const box = (x: number, y: number, h = 20) => ({ x, y, w: 10, h });
  expect(inReadingOrder([box(50, 0), box(0, 4), box(0, 40), box(90, 2)]).map(({ x, y }) => [x, y])).toEqual([[0, 4], [50, 0], [90, 2], [0, 40]]);
});

describe("taps", () => {
  const boxes = [
    { x: 10, y: 10, w: 20, h: 10 },
    { x: 60, y: 10, w: 10, h: 10 },
  ];
  it("measure from the rim of a box", () => {
    expect(distanceTo(boxes[0], 15, 15)).toBe(0);
    expect(distanceTo(boxes[0], 33, 24)).toBe(5);
  });
  it("take the nearest box within reach", () => {
    expect(hit(boxes, 34, 12, 10)).toBe(0);
    expect(hit(boxes, 52, 12, 30)).toBe(1);
    expect(hit(boxes, 45, 40, 10)).toBe(-1);
  });
  it("take the smaller of two boxes that lie on each other", () => {
    const large = { x: 0, y: 0, w: 100, h: 100 };
    expect(hit([large, ...boxes], 65, 15, 0)).toBe(2);
    expect(hit([...boxes, large], 65, 15, 0)).toBe(1);
    expect(hit([...boxes, large], 90, 90, 0)).toBe(2);
  });
});
