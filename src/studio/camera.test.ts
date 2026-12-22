import { describe, expect, it } from "vitest";
import { between, fit, hold, largest, lookAt, step, toPicture, toWindow, zoomAt } from "./camera";

const room = { width: 1000, height: 700 };

describe("the camera", () => {
  it("shows the whole picture in the middle", () => {
    const camera = fit({ width: 2000, height: 1000 }, room);
    expect(camera.zoom).toBeCloseTo(0.482, 3);
    expect(camera.x).toBeCloseTo(18, 6);
    expect(camera.y).toBeCloseTo((700 - 482) / 2, 6);
  });
  it("leaves hardly any room around the picture on a phone", () => {
    const camera = fit({ width: 780, height: 1688 }, { width: 390, height: 520 });
    expect(camera.zoom).toBeCloseTo((520 - 16) / 1688, 6);
    expect(camera.y).toBeCloseTo(8, 6);
    expect(fit({ width: 1280, height: 920 }, { width: 390, height: 520 }).zoom).toBeCloseTo((390 - 16) / 1280, 6);
  });
  it("enlarges small pictures by whole numbers only", () => {
    expect(fit({ width: 100, height: 100 }, room).zoom).toBe(6);
    expect(fit({ width: 10, height: 10 }, room).zoom).toBe(8);
    expect(fit({ width: 700, height: 400 }, room).zoom).toBeCloseTo(964 / 700, 6);
  });
  it("starts a very tall page at its top, wide enough to read", () => {
    const camera = fit({ width: 1440, height: 12_000 }, room);
    expect(camera.zoom).toBeCloseTo((964 / 1440) * 0.6, 6);
    expect(camera.y).toBe(18);
  });
  it("keeps the point under the pointer when it zooms", () => {
    const picture = { width: 3000, height: 3000 };
    const camera = fit(picture, room);
    const pointer = { x: 520, y: 330 };
    const next = zoomAt(camera, 2, pointer, picture, room);
    const [before, after] = [toPicture(camera, pointer), toPicture(next, pointer)];
    expect(after.x).toBeCloseTo(before.x, 6);
    expect(after.y).toBeCloseTo(before.y, 6);
    expect(zoomAt(camera, 1000, pointer, picture, room).zoom).toBe(largest);
    const there = toWindow(next, after);
    expect(there.x).toBeCloseTo(pointer.x, 6);
  });
  it("does not let the picture leave the window", () => {
    const picture = { width: 1000, height: 1000 };
    expect(hold({ zoom: 2, x: 500, y: -9000 }, picture, room)).toEqual({ zoom: 2, x: 18, y: 700 - 2000 - 18 });
    expect(hold({ zoom: 0.1, x: 500, y: -90 }, picture, room)).toEqual({ zoom: 0.1, x: 450, y: 300 });
  });
  it("steps through round numbers", () => {
    expect(step(0.48, 1)).toBe(0.5);
    expect(step(1, 1)).toBe(1.5);
    expect(step(1, -1)).toBe(0.75);
    expect(step(largest, 1)).toBe(largest);
  });
  it("brings an area to the middle, but not closer than useful", () => {
    const picture = { width: 1280, height: 920 };
    const camera = lookAt({ x: 600, y: 400, w: 20, h: 10 }, picture, room);
    expect(camera.zoom).toBe(6);
    expect(toPicture(camera, { x: 500, y: 350 })).toEqual({ x: 610, y: 405 });
    expect(lookAt({ x: 0, y: 0, w: 1280, h: 920 }, picture, room).zoom).toBeCloseTo(fit(picture, room).zoom, 6);
  });
  it("flies from one look to another", () => {
    const [from, to] = [{ zoom: 1, x: 0, y: 0 }, { zoom: 4, x: -900, y: -200 }];
    expect(between(from, to, 0, room)).toEqual(from);
    const end = between(from, to, 1, room);
    expect(end.zoom).toBeCloseTo(4, 6);
    expect(end.x).toBeCloseTo(-900, 6);
    expect(between(from, to, 0.5, room).zoom).toBeCloseTo(2, 6);
  });
});
