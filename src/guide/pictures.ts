// The small pictures of the guide. Only the screens are painted by hand. What
// changed on them, what is soft and which areas there are is worked out by the
// same engine as in the editor, when the site is built.
import { type Area, areasOf } from "../engine/areas";
import { type Box, diff, type Diff, type DiffOptions, distance } from "../engine/diff";
import { type Look, paint } from "../engine/paint";
import { type Band, lineUp } from "../engine/rows";
import type { View } from "../studio/views";

export type Colour = readonly [number, number, number];
export type Small = { width: number; height: number; data: Uint8ClampedArray };

export const rgb = (hex: string): Colour => [Number.parseInt(hex.slice(1, 3), 16), Number.parseInt(hex.slice(3, 5), 16), Number.parseInt(hex.slice(5, 7), 16)];
const paper = rgb("#ffffff");
const ink = rgb("#15151a");

function blank(width: number, height: number, colour: Colour): Small {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let at = 0; at < data.length; at += 4) data.set([...colour, 255], at);
  return { width, height, data };
}
const put = ({ width, data }: Small, x: number, y: number, colour: Colour): void => {
  data.set([...colour, 255], (y * width + x) * 4);
};
const copyOf = ({ width, height, data }: Small): Small => ({ width, height, data: data.slice() });

/** One letter for each pixel. */
const colours: Record<string, Colour> = {
  n: rgb("#102a3d"),
  s: rgb("#1f5e78"),
  r: rgb("#e8573a"),
  w: rgb("#f6f7f1"),
  y: rgb("#ffb22e"),
  k: rgb("#0c1d2b"),
  b: rgb("#3e8ed0"),
  g: rgb("#081520"),
  m: rgb("#fff0cb"),
};
function painted(rows: readonly string[]): Small {
  const small = blank(rows[0].length, rows.length, paper);
  rows.forEach((row, y) => {
    [...row].forEach((letter, x) => {
      put(small, x, y, colours[letter]);
    });
  });
  return small;
}

const options: DiffOptions = { tolerance: 5, measure: "eye", ignoreSoft: true };
const compared = (a: Small, b: Small, more: Partial<DiffOptions> = {}): Diff => diff(a.data, b.data, a.width, a.height, { ...options, ...more });
const shownAs = (look: Look, a: Small, b: Small, { map }: Diff): Small => ({ width: a.width, height: a.height, data: paint(look, a.data, b.data, map) });
const difference = (a: Small, b: Small, found: Diff): Small => shownAs("difference", a, b, found);

/** A lighthouse. In the later picture the lamp is out, a stripe is blue, and a gull has come. */
function pair(): { a: Small; b: Small } {
  const head = ["nnnnnnnrnnnnnnn", "nnnnnnrrrnnnnnn", "nmmnnrrrrrnnnnn"];
  const foot = ["nnnnwwwwwwwnnnn", "nnnnwwwwwwwnnnn", "nnnnrrrrrrrnnnn", "ssssrrrrrrrssss", "sssswwwkwwwssss", "ssgggwwkwwgggss", "ggggggggggggggg"];
  const a = painted([...head, "nmmnnkyyyknnnnn", "nnnnnkyyyknnnnn", "nnnnkkkkkkknnnn", "nnnnnwwwwwnnnnn", "nnnnnwwwwwnnnnn", "nnnnnrrrrrnnnnn", "nnnnnrrrrrnnnnn", ...foot]);
  const b = painted([...head, "nmmnnknnnknwnwn", "nnnnnknnnknnwnn", "nnnnkkkkkkknnnn", "nnnnnwwwwwnnnnn", "nnnnnwwwwwnnnnn", "nnnnnbbbbbnnnnn", "nnnnnbbbbbnnnnn", ...foot]);
  return { a, b };
}
export function lighthouse(): { a: Small; b: Small; found: Small; areas: Area[] } {
  const { a, b } = pair();
  const found = compared(a, b);
  return { a, b, found: difference(a, b, found), areas: areasOf(found.map, a.width, a.height, 2, found.power).list };
}

/** The same pair in every view of the editor. */
export function looks(): Record<View, Small> {
  const { a, b } = pair();
  const found = compared(a, b);
  const both = (mix: (x: number, one: number, two: number) => number): Small => ({ ...a, data: a.data.map((one, at) => mix((at >> 2) % a.width, one, b.data[at])) });
  return {
    split: both((x, one, two) => (x * 2 < a.width - 1 ? one : two)),
    blend: both((_, one, two) => (one + two) / 2),
    overlay: shownAs("overlay", a, b, found),
    difference: difference(a, b, found),
    mask: shownAs("mask", a, b, found),
  };
}

/** Pairs of colours and how far they are apart. */
export const scale = (
  [
    ["#ffb22e", "#ffb837"],
    ["#3e8ed0", "#007fa8"],
    ["#ffb22e", "#fff0cb"],
    ["#e8573a", "#3e8ed0"],
    ["#d6006c", "#ffffff"],
    ["#000000", "#ffffff"],
  ] as const
).map(([one, two]) => ({ one, two, apart: distance(rgb(one), rgb(two)) }));

/** A round shape with smooth edges: every pixel is as dark as the share of it that the shape covers. */
function disc(small: Small, x: number, y: number, radius: number): void {
  const fine = 8;
  for (let row = 0; row < small.height; row += 1) {
    for (let column = 0; column < small.width; column += 1) {
      let inside = 0;
      for (let v = 0; v < fine; v += 1) {
        for (let u = 0; u < fine; u += 1) if (Math.hypot(column + (u + 0.5) / fine - x, row + (v + 0.5) / fine - y) <= radius) inside += 1;
      }
      const share = inside / fine ** 2;
      if (share) put(small, column, row, [0, 1, 2].map((part) => Math.round(paper[part] + (ink[part] - paper[part]) * share)) as unknown as Colour);
    }
  }
}

/** The same dot, smoothed by two different machines, and one real change beside it. */
export function edges(): { a: Small; b: Small; all: Small; counted: Small } {
  const a = blank(17, 13, paper);
  disc(a, 6.5, 6.5, 4.8);
  const b = blank(17, 13, paper);
  disc(b, 6.62, 6.4, 4.8);
  for (const [x, y] of [[13, 8], [14, 8], [13, 9], [14, 9]]) put(b, x, y, ink);
  return { a, b, all: difference(a, b, compared(a, b, { ignoreSoft: false })), counted: difference(a, b, compared(a, b)) };
}

const letters: Record<string, readonly string[]> = {
  A: [".#.", "#.#", "###", "#.#", "#.#"],
  E: ["###", "#..", "##.", "#..", "###"],
  I: ["#", "#", "#", "#", "#"],
  L: ["#..", "#..", "#..", "#..", "###"],
  S: [".##", "#..", ".#.", "..#", "##."],
  W: ["#.#", "#.#", "#.#", "###", "#.#"],
  "1": [".#.", "##.", ".#.", ".#.", "###"],
  "2": ["##.", "..#", ".#.", "#..", "###"],
  "4": ["#.#", "#.#", "###", "..#", "..#"],
  "6": [".##", "#..", "##.", "#.#", ".#."],
  "7": ["###", "..#", ".#.", ".#.", ".#."],
  ":": [".", "#", ".", "#", "."],
  " ": ["..", "..", "..", "..", ".."],
};
function write(small: Small, text: string, x: number, y: number, colour: Colour): void {
  let at = x;
  for (const letter of text) {
    const shape = letters[letter];
    shape.forEach((row, down) => {
      [...row].forEach((dot, across) => {
        if (dot === "#") put(small, at + across, y + down, colour);
      });
    });
    at += shape[0].length + 1;
  }
}

/** Three words that were added, once as single letters and once joined over a larger gap. */
export function words(): { picture: Small; letters: Area[]; words: Area[] } {
  const a = blank(43, 9, paper);
  const b = copyOf(a);
  write(b, "ALL IS WELL", 2, 2, ink);
  const found = compared(a, b);
  const joined = (gap: number) => areasOf(found.map, a.width, a.height, gap, found.power).list;
  return { picture: difference(a, b, found), letters: joined(1), words: joined(3) };
}

/** A bar with a clock that went on by a minute, and the zone that covers it. */
export function clock(): { picture: Small; zone: Box; open: Area[]; covered: Area[] } {
  const night = rgb("#102a3d");
  const a = blank(43, 9, night);
  for (const [x, y, w, h, colour] of [[2, 3, 3, 3, colours.y], [7, 4, 9, 1, colours.w]] as const) {
    for (let row = y; row < y + h; row += 1) for (let column = x; column < x + w; column += 1) put(a, column, row, colour);
  }
  const b = copyOf(a);
  write(a, "21:46", 24, 2, colours.w);
  write(b, "21:47", 24, 2, colours.w);
  const zone: Box = { x: 23, y: 1, w: 19, h: 7 };
  const areas = (zones: readonly Box[]) => {
    const { map, power } = compared(a, b, { zones });
    return areasOf(map, a.width, a.height, 3, power).list;
  };
  return { picture: b, zone, open: areas([]), covered: areas([zone]) };
}

/** What a page is made of, from top to bottom, for the drawing of a page that moved. */
export type Block = { kind: "bar" | "banner" | "line" | "picture" | "gap"; from: number; rows: number; wide: number };
const page = (parts: readonly (readonly [Block["kind"], number, number?])[]): Block[] => {
  let from = 0;
  return parts.map(([kind, rows, wide = 1]) => {
    const block = { kind, from, rows, wide };
    from += rows;
    return block;
  });
};
/** Every row that has something on it is one of its kind, and rows of a gap are all alike. */
const rowsOf = (blocks: readonly Block[]): Float64Array => Float64Array.from(blocks.flatMap(({ kind, rows, wide }, index) => Array.from({ length: rows }, (_, row) => (kind === "gap" ? 0 : kind === "banner" ? 9_000 + row : Math.round(wide * 1000) * 100 + row + (kind === "bar" ? index : 50)))));

export function moved(): { a: Block[]; b: Block[]; bands: Band[]; rows: { a: number; b: number } } {
  const rest = [["gap", 5], ["line", 5, 0.62], ["gap", 4], ["line", 2, 0.9], ["gap", 2], ["line", 2, 0.84], ["gap", 2], ["line", 2, 0.55], ["gap", 5], ["picture", 22], ["gap", 5], ["line", 2, 0.88], ["gap", 2], ["line", 2, 0.7], ["gap", 5]] as const;
  const a = page([["bar", 8], ...rest]);
  const b = page([["bar", 8], ["banner", 11], ...rest]);
  const [one, two] = [rowsOf(a), rowsOf(b)];
  return { a, b, bands: lineUp(one, two).bands, rows: { a: one.length, b: two.length } };
}
