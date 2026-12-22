import { describe, expect, it } from "vitest";
import { usual } from "./compare";
import { diff } from "./diff";
import { cyan, magenta, paint, violet } from "./paint";
import { Sheet } from "./picture.fixture";

const [red, blue]: [number, number, number][] = [[232, 87, 58], [62, 142, 208]];
/** White paper. Something black came, something black went, and something red turned blue. */
const a = new Sheet(40, 20).box(20, 2, 6, 6).box(30, 2, 6, 6, red);
const b = new Sheet(40, 20).box(2, 2, 6, 6).box(30, 2, 6, 6, blue);
const { map } = diff(a.data, b.data, 40, 20, usual);
const at = (picture: Uint8ClampedArray, x: number, y: number) => [...picture.slice((y * 40 + x) * 4, (y * 40 + x) * 4 + 4)];
/** How far two colours are apart in the channel in which they differ most. */
const apart = (one: readonly number[], two: readonly number[]) => Math.max(...[0, 1, 2].map((channel) => Math.abs(one[channel] - two[channel])));

describe("a comparison as a picture", () => {
  it("marks what changed and lets the rest step back", () => {
    const picture = paint("difference", a.data, b.data, map);
    for (const x of [4, 22, 32]) expect(at(picture, x, 4)).toEqual([...magenta, 255]);
    expect(at(picture, 15, 15)).toEqual([255, 255, 255, 255]);
  });
  it("is black and white as a mask", () => {
    const picture = paint("mask", a.data, b.data, map);
    expect(at(picture, 4, 4)).toEqual([255, 255, 255, 255]);
    expect(at(picture, 15, 15)).toEqual([0, 0, 0, 255]);
    expect(new Set(picture).size).toBe(2);
  });
  it("prints what came, what went and what has another colour in three inks", () => {
    const picture = paint("overlay", a.data, b.data, map);
    expect(at(picture, 4, 4)).toEqual([...magenta, 255]);
    expect(at(picture, 22, 4)).toEqual([...cyan, 255]);
    expect(apart(at(picture, 32, 4), violet)).toBeLessThan(12);
    // Paper stays paper, and nothing is see-through.
    const [r, g, blueOfPaper, alpha] = at(picture, 15, 15);
    expect([r, g, blueOfPaper, alpha]).toEqual([255, 255, 255, 255]);
  });
  it("keeps text grey that only got a little darker", () => {
    const [one, two] = [new Sheet(8, 8).box(0, 0, 8, 8, [120, 120, 120]), new Sheet(8, 8).box(0, 0, 8, 8, [90, 90, 90])];
    const { map: all } = diff(one.data, two.data, 8, 8, { ...usual, ignoreSoft: false });
    const colour = [...paint("overlay", one.data, two.data, all).slice(0, 3)];
    expect(apart(colour, violet)).toBeGreaterThan(20);
    expect(colour[0]).toBeGreaterThan(colour[1]);
  });
});
