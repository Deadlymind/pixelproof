import { describe, expect, it } from "vitest";
import { scenes, wall } from "../scenes";
import { clock, codeOf, daily, distanceTo, goal, hit, nameAreas, readCode, roundOf } from "./round";

describe("the screens", () => {
  it("have enough changes to choose from, each with its own name", () => {
    expect(scenes).toHaveLength(3);
    for (const { changes } of scenes) {
      expect(changes.length).toBeGreaterThanOrEqual(12);
      expect(new Set(changes.map(({ id }) => id)).size).toBe(changes.length);
      expect(new Set(changes.map(({ says }) => says)).size).toBe(changes.length);
    }
    expect(new Set(wall.map(({ file }) => file)).size).toBe(24);
  });
});

describe("a round", () => {
  it("has seven different changes and is the same every time", () => {
    for (let seed = 1; seed < 300; seed += 1) {
      const code = { scene: seed % 3, seed };
      const { changes } = roundOf(code);
      expect(new Set(changes).size).toBe(goal);
      expect(roundOf(code).changes).toEqual(changes);
    }
  });
  it("uses every change of a screen sooner or later", () => {
    for (const scene of [0, 1, 2]) {
      const used = new Set(Array.from({ length: 60 }, (_, seed) => roundOf({ scene, seed }).changes.map(({ id }) => id)).flat());
      expect(used.size).toBe(scenes[scene].changes.length);
    }
  });
  it("travels as a short code", () => {
    expect(codeOf({ scene: 1, seed: 48213 })).toBe("2-48213");
    expect(readCode("2-48213")).toEqual({ scene: 1, seed: 48213 });
    for (const wrong of ["", "4-1", "0-1", "2-", "2-1.5", "2-123456789", "x", null, undefined]) expect(readCode(wrong)).toBeNull();
    expect(readCode(`1-${daily(Date.UTC(2026, 0, 1))}`)).not.toBeNull();
    expect(daily(Date.UTC(2026, 0, 1, 23))).toBe(daily(Date.UTC(2026, 0, 1, 1)));
  });
});

describe("taps", () => {
  const areas = [
    { x: 10, y: 10, w: 20, h: 10, pixels: 1 },
    { x: 60, y: 10, w: 10, h: 10, pixels: 1 },
  ];
  it("measure from the rim of a box", () => {
    expect(distanceTo(areas[0], 15, 15)).toBe(0);
    expect(distanceTo(areas[0], 33, 24)).toBe(5);
  });
  it("take the nearest area within reach", () => {
    expect(hit(areas, 34, 12, 10)).toBe(0);
    expect(hit(areas, 52, 12, 30)).toBe(1);
    expect(hit(areas, 45, 40, 10)).toBe(-1);
  });
  it("give every area the name of the change it comes from", () => {
    const changes = [
      { id: "b", says: "B", at: [32, 7] as const },
      { id: "a", says: "A", at: [8, 7] as const },
    ];
    expect(nameAreas(areas, changes, 2).map((change) => change?.id)).toEqual(["a", "b"]);
  });
});

it("writes the time like a stopwatch", () => {
  expect([0, 9.9, 72, 605].map(clock)).toEqual(["0:00", "0:09", "1:12", "10:05"]);
});
