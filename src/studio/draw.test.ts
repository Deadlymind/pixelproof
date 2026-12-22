import { describe, expect, it } from "vitest";
import { handleAt } from "./draw";

const room = { width: 800, height: 600 };

describe("the handle of the edge", () => {
  it("sits in the middle of what can be seen of the picture", () => {
    expect(handleAt(400, 100, 500, room, null)).toBe(300);
    // A page that is taller than the window.
    expect(handleAt(400, -900, 2000, room, null)).toBe(300);
    expect(handleAt(400, 200, 2000, room, null)).toBe(400);
  });
  it("makes room for the chosen area when the edge runs through it", () => {
    const area = { x: 350, y: 250, w: 100, h: 100 };
    expect(handleAt(400, 100, 500, room, area)).toBe(396);
    expect(handleAt(700, 100, 500, room, area)).toBe(300);
    // No room below it: above it, and for an area as tall as the window at the lower rim.
    expect(handleAt(400, 100, 500, room, { ...area, h: 300 })).toBe(204);
    expect(handleAt(400, 0, 600, room, { ...area, y: 10, h: 580 })).toBe(576);
  });
});
