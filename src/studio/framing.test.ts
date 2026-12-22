import { describe, expect, it } from "vitest";
import { cropOf, sameSpot, tagSpot } from "./framing";

const picture = { width: 1000, height: 800 };
const holds = (crop: { x: number; y: number; w: number; h: number }, area: { x: number; y: number; w: number; h: number }) => crop.x <= area.x && crop.y <= area.y && crop.x + crop.w >= area.x + area.w && crop.y + crop.h >= area.y + area.h;

describe("the crop of an area", () => {
  it("has the shape of its frame and shows the whole area with some air", () => {
    for (const area of [{ x: 400, y: 300, w: 20, h: 10 }, { x: 100, y: 500, w: 300, h: 8 }, { x: 500, y: 100, w: 6, h: 400 }]) {
      const crop = cropOf(area, 1.5, picture);
      expect(crop.w / crop.h).toBeCloseTo(1.5, 6);
      expect(holds(crop, area)).toBe(true);
      expect(crop.w).toBeGreaterThan(area.w);
    }
  });
  it("stays inside the picture", () => {
    const crop = cropOf({ x: 990, y: 0, w: 10, h: 10 }, 1.5, picture);
    expect(crop.x + crop.w).toBe(1000);
    expect(crop.y).toBe(0);
  });
  it("shows the picture as large as it can when the area covers all of it", () => {
    const crop = cropOf({ x: 0, y: 0, w: 1000, h: 800 }, 1.5, picture);
    expect(crop.w).toBe(1000);
    expect(crop.y + crop.h / 2).toBeCloseTo(400, 6);
  });
});

describe("the same spot", () => {
  const areas = [
    { x: 0, y: 0, w: 10, h: 10 },
    { x: 20, y: 0, w: 30, h: 10 },
  ];
  it("is the area that shares most with the old one", () => {
    expect(sameSpot(areas, { x: 8, y: 0, w: 20, h: 10 })).toBe(1);
    expect(sameSpot(areas, { x: 2, y: 2, w: 3, h: 3 })).toBe(0);
  });
  it("is nowhere when the area is gone", () => {
    expect(sameSpot(areas, { x: 12, y: 0, w: 5, h: 5 })).toBe(-1);
    expect(sameSpot([], { x: 0, y: 0, w: 5, h: 5 })).toBe(-1);
    expect(sameSpot(areas, null)).toBe(-1);
  });
});

describe("the number of a frame", () => {
  const room = { width: 200, height: 100 };
  const size = { width: 20, height: 10 };
  it("stands above it, and never outside of the window", () => {
    expect(tagSpot({ x: 50, y: 40, w: 30, h: 20 }, size, room, [])).toEqual({ x: 50, y: 30, w: 20, h: 10 });
    expect(tagSpot({ x: 50, y: 5, w: 30, h: 20 }, size, room, [])).toEqual({ x: 50, y: 25, w: 20, h: 10 });
    expect(tagSpot({ x: 190, y: 40, w: 30, h: 20 }, size, room, [])).toMatchObject({ x: 178, y: 30 });
  });
  it("gives way to a number that is already there", () => {
    const first = { x: 60, y: 30, w: 20, h: 10 };
    expect(tagSpot({ x: 50, y: 40, w: 8, h: 8 }, size, room, [first])).toMatchObject({ x: 50, y: 48 });
    const below = { x: 52, y: 48, w: 40, h: 10 };
    expect(tagSpot({ x: 50, y: 40, w: 8, h: 8 }, size, room, [first, below])).toMatchObject({ x: 30, y: 40 });
  });
  it("is left out where there is no room", () => {
    expect(tagSpot({ x: -10, y: -10, w: 400, h: 400 }, size, room, [])).toBeNull();
  });
});
