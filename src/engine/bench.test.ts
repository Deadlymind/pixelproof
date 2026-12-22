import { describe, expect, it } from "vitest";
import { Bench, type Hint, type Probe } from "./bench";
import { Sheet } from "./picture.fixture";
import { findShift } from "./shift";

const page = (height: number) => new Sheet(320, height).box(0, 0, 320, 36, [20, 40, 80]).text(16, 60, 280, 14);
/** The page with a yellow banner between its header and its text. */
const withBanner = (height: number, rows: number) => {
  const sheet = new Sheet(320, height).box(0, 0, 320, 36, [20, 40, 80]).box(0, 40, 320, rows, [255, 212, 0]);
  const text = page(height + rows);
  const below = text.data.subarray(40 * 320 * 4, (height - rows) * 320 * 4);
  sheet.data.set(below, (40 + rows) * 320 * 4);
  return sheet;
};
const hintFor = (a: Sheet, b: Sheet, rowsA = a.height): Hint => {
  const bench = new Bench();
  bench.answer({ kind: "load", frames: { width: a.width, height: a.height, a: a.data.slice(), b: b.data.slice() } });
  return bench.answer({ kind: "hint", rowsA, rowsB: b.height }) as Hint;
};

describe("a better way to lay two pictures on each other", () => {
  it("is a move when all of the page has slipped", () => {
    expect(hintFor(page(300), page(300).moved(0, 1))).toMatchObject({ shift: { x: 0, y: 1 }, lining: null });
    expect(hintFor(page(300), page(300).moved(-4, 2))).toMatchObject({ shift: { x: -4, y: 2 }, lining: null });
  });
  it("is lining up the rows when something was added in between", () => {
    const taller = hintFor(page(340), withBanner(340, 40), 300);
    expect(taller).toMatchObject({ shift: null, lining: { added: 40, removed: 0 } });
    expect(hintFor(page(300), withBanner(300, 40))).toMatchObject({ shift: null, lining: { added: 40, removed: 40 } });
  });
  it("does not push a banner out of the picture, however little there is below it", () => {
    // A window of 400 × 300: four lines of text on white, and later a banner of 40 rows above them.
    const text = (sheet: Sheet, y: number) => sheet.text(20, y, 340, 4);
    const [a, b] = [text(new Sheet(400, 300), 30), text(new Sheet(400, 300).box(0, 0, 400, 40, [255, 212, 0]).box(16, 12, 200, 14), 70)];
    expect(findShift(a.data, b.data, 400, 300)).toMatchObject({ x: 0, y: 40 });
    expect(hintFor(a, b)).toMatchObject({ shift: null, lining: { added: 40, removed: 40 } });
    // The other way round it is the earlier picture that has something to lose.
    expect(hintFor(b, a)).toMatchObject({ shift: null, lining: { added: 40, removed: 40 } });
    // An empty strip is nothing to lose: then the page has simply moved.
    expect(hintFor(a, text(new Sheet(400, 300), 70))).toMatchObject({ shift: { x: 0, y: 40 }, lining: null });
  });
  it("is nothing at all when the page has not moved", () => {
    expect(hintFor(page(300), page(300).box(200, 100, 30, 20, [214, 0, 108]))).toEqual({ shift: null, lining: null });
  });
});

describe("one pixel", () => {
  const bench = new Bench();
  bench.answer({ kind: "load", frames: { width: 4, height: 3, a: new Sheet(4, 3).data, b: new Sheet(4, 3).box(1, 2, 1, 1).data } });
  it("has two colours and a distance", () => {
    expect(bench.answer({ kind: "probe", x: 1, y: 2, measure: "channel" })).toEqual({ a: [255, 255, 255], b: [0, 0, 0], distance: 100 } satisfies Probe);
    expect(bench.answer({ kind: "probe", x: 0, y: 0, measure: "eye" })).toMatchObject({ distance: 0 });
  });
  it("outside of the picture is not there", () => {
    for (const [x, y] of [[4, 0], [0, 3], [-1, 0], [0.5, 0]]) expect(bench.answer({ kind: "probe", x, y, measure: "eye" })).toBeNull();
  });
});
