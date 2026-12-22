import { describe, expect, it } from "vitest";
import { beyondIn, beyondOf, sameBytes } from "./beyond";

const text = (words: string) => [...words].map((letter) => letter.charCodeAt(0));
const long = (value: number) => [value >>> 24, (value >> 16) & 255, (value >> 8) & 255, value & 255];
const bytes = (...parts: (number | number[])[]) => Uint8Array.from(parts.flat());

/** One picture of a GIF: its place, its colours, the size of its codes, one block of them and the end of it. */
const picture = (own = false) => [0x2c, 0, 0, 0, 0, 1, 0, 1, 0, own ? 0x80 : 0, ...(own ? [0, 0, 0, 9, 9, 9] : []), 2, 2, 0x44, 1, 0];
const pause = [0x21, 0xf9, 4, 0, 10, 0, 0, 0];
const again = [0x21, 0xff, 11, ...text("NETSCAPE2.0"), 3, 1, 0, 0, 0];
const gif = (...parts: number[][]) => bytes(text("GIF89a"), [1, 0, 1, 0, 0x80, 0, 0], [0, 0, 0, 255, 255, 255], ...parts, 0x3b);

const chunk = (kind: string, data: number[]) => [...long(data.length), ...text(kind), ...data, 0, 0, 0, 0];
const png = (depth: number, ...chunks: number[][]) => bytes([137, 80, 78, 71, 13, 10, 26, 10], chunk("IHDR", [...long(4), ...long(3), depth, 6, 0, 0, 0]), ...chunks, chunk("IDAT", [1, 2, 3]));
const webp = (kind: string, flags: number) => bytes(text("RIFF"), [40, 0, 0, 0], text("WEBP"), text(kind), [10, 0, 0, 0], flags, Array(20).fill(0));
const avif = (brand: string, flags: number) => bytes(long(24), text("ftyp"), text(brand), long(0), text("mif1miaf"), long(30), text("meta"), long(12), text("av1C"), [0x81, 0, flags, 0]);

describe("what a file holds beyond the picture that a browser shows", () => {
  it("is the rest of an animation", () => {
    expect(beyondOf(gif(again, pause, picture(), pause, picture(true)))).toEqual(["frames"]);
    expect(beyondOf(png(8, chunk("acTL", [...long(3), ...long(0)])))).toEqual(["frames"]);
    expect(beyondOf(webp("VP8X", 2))).toEqual(["frames"]);
    expect(beyondOf(avif("avis", 0))).toEqual(["frames"]);
  });
  it("is what 8 bits cannot hold", () => {
    expect(beyondOf(png(16))).toEqual(["depth"]);
    expect(beyondOf(avif("avif", 0x40))).toEqual(["depth"]);
  });
  it("is nothing in an ordinary file", () => {
    for (const file of [gif(pause, picture(true)), png(8), png(8, chunk("tEXt", text("acTL"))), png(8, chunk("acTL", [...long(1), ...long(0)])), webp("VP8X", 0x10), webp("VP8L", 2), avif("avif", 0), bytes(text("BM"), Array(60).fill(0)), bytes(text("<svg xmlns='http://www.w3.org/2000/svg'/>")), bytes(1, 2)]) expect(beyondOf(file)).toEqual([]);
  });
  it("is found at the end of a long GIF, too", async () => {
    // Half a megabyte of a first picture.
    const first = [...picture().slice(0, 11), ...Array.from({ length: 2000 }, () => [255, ...Array(255).fill(7)]).flat(), 0];
    expect(await beyondIn(new Blob([gif(first, picture())]))).toEqual(["frames"]);
    expect(await beyondIn(new Blob([gif(first)]))).toEqual([]);
  });
});

describe("two files", () => {
  it("are the same only to the last byte", async () => {
    const [one, two] = [new Blob([png(16)]), new Blob([png(16)])];
    expect(await sameBytes(one, two)).toBe(true);
    expect(await sameBytes(one, new Blob([png(8)]))).toBe(false);
    expect(await sameBytes(one, new Blob([png(16), "x"]))).toBe(false);
  });
});
