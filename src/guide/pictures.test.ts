import { describe, expect, it } from "vitest";
import { distance } from "../engine/diff";
import { clock, edges, lighthouse, looks, moved, scale, type Small, words } from "./pictures";

/** How many pixels of a picture have one colour. */
const count = ({ data }: Small, wanted: string) => {
  let found = 0;
  for (let at = 0; at < data.length; at += 4) if (data.slice(at, at + 3).join() === wanted) found += 1;
  return found;
};
const magenta = "214,0,108";

// The guide says these things in words, next to the pictures.
describe("the pictures of the guide", () => {
  it("finds the lamp, the gull and the stripe", () => {
    expect(lighthouse().areas).toHaveLength(3);
  });
  it("shows the pair in five ways that differ", () => {
    const all = Object.values(looks()).map(({ data }) => data.join());
    expect(new Set(all).size).toBe(5);
    // The lamp went dark, the gull is light, and the stripe is another colour: every ink of the overlay is there.
    const at = (x: number, y: number) => [...looks().overlay.data.slice((y * 15 + x) * 4, (y * 15 + x) * 4 + 3)];
    const [lamp, gull, stripe] = [at(7, 3), at(11, 3), at(7, 8)];
    expect(lamp[0]).toBeGreaterThan(lamp[2]);
    expect(gull[2]).toBeGreaterThan(gull[0]);
    expect(stripe[1]).toBeLessThan(Math.min(stripe[0], stripe[2]) - 20);
  });
  it("counts only the square, although the edges of the dot differ too", () => {
    const { all, counted } = edges();
    expect(count(counted, magenta)).toBe(4);
    expect(count(all, magenta)).toBeGreaterThan(20);
  });
  it("sees nine letters or three words", () => {
    const found = words();
    expect(found.letters).toHaveLength(9);
    expect(found.words).toHaveLength(3);
  });
  it("covers the clock with a zone", () => {
    const { open, covered } = clock();
    expect(open).toHaveLength(1);
    expect(covered).toHaveLength(0);
  });
  it("finds that only the banner is new", () => {
    const { bands } = moved();
    expect(bands.map(({ a, b }) => [a !== null, b !== null])).toEqual([[true, true], [false, true], [true, true]]);
    expect(bands[1].rows).toBe(11);
  });
  it("places the colours in the order of their distance", () => {
    const apart = scale.map((one) => one.apart);
    expect(apart).toEqual([...apart].sort((one, two) => one - two));
    expect(apart[0]).toBeLessThan(5);
    expect(apart.at(-1)).toBeCloseTo(100);
  });
  it("takes 12 steps of grey for the same and 13 for a change", () => {
    const grey = (value: number) => [value, value, value] as const;
    for (const from of [0, 60, 128, 200, 242]) {
      expect(distance(grey(from), grey(from + 12))).toBeLessThanOrEqual(5);
      expect(distance(grey(from), grey(from + 13))).toBeGreaterThan(5);
    }
  });
});
