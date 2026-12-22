import { describe, expect, it } from "vitest";
import { labelsOf } from "./names";
import { type Arrival, blank, changePair, defaults, isEmpty, isSet, moveZones, nothing, pairUp, picturesOf, place, removePair, separate, setSide, startsAnew, stem, swap, swapAll, type Work, zoneAround, zoneEverywhere } from "./work";

const file = (path: string, changedAt = 0): Arrival => ({ picture: { id: path, name: path.replace(/^.*\//, "") }, path, changedAt });
const names = (work: Work) => work.pairs.map(({ name, a, b }) => [name, a?.id, b?.id]);

describe("pictures that arrive", () => {
  it("one alone waits for the other half, and the next one fills it", () => {
    const first = place({ ...nothing, sample: true }, null, [file("home.png")]);
    expect(first).toMatchObject({ what: "half" });
    expect(names(first.work)).toEqual([["home", "home.png", undefined]]);
    const second = place(first.work, first.open, [file("home (1).png")]);
    expect(second).toMatchObject({ what: "filled", open: first.open });
    expect(names(second.work)).toEqual([["home", "home.png", "home (1).png"]]);
    const third = place(second.work, second.open, [file("home (2).png")]);
    expect(third.what).toBe("replaced");
    expect(names(third.work)).toEqual([["home", "home.png", "home (2).png"]]);
  });
  it("two are a pair: by name, or else the older file first", () => {
    expect(names(place(nothing, null, [file("cart.after.png"), file("cart.before.png")]).work)).toEqual([["cart", "cart.before.png", "cart.after.png"]]);
    expect(names(place(nothing, null, [file("one.png", 200), file("two.png", 100)]).work)).toEqual([["one", "two.png", "one.png"]]);
  });
  it("many are a set, matched by name", () => {
    const placed = place({ ...nothing, sample: true }, "x", [file("old/a.png"), file("old/b.png"), file("new/b.png"), file("new/a.png"), file("new/c.png")]);
    expect(placed).toMatchObject({ what: "set", open: null });
    expect(names(placed.work)).toEqual([["a", "old/a.png", "new/a.png"], ["b", "old/b.png", "new/b.png"]]);
    expect(placed.work.loose).toEqual([{ id: "new/c.png", name: "c.png", side: "b", path: "new/c.png" }]);
    expect(isSet(placed.work)).toBe(true);
    expect(placed.work.sample).toBeUndefined();
    expect(picturesOf(placed.work)).toHaveLength(5);
  });
  it("a later version of the same names replaces what is there and keeps its zones", () => {
    const { work } = place(nothing, null, ["a.before.png", "a.after.png", "b.before.png", "b.after.png"].map((path) => file(path)));
    const zoned = changePair(work, work.pairs[0].id, (pair) => ({ ...pair, zones: [zoneAround({ x: 10, y: 10, w: 5, h: 5 })] }));
    const again: Arrival[] = [{ ...file("a.after.png"), picture: { id: "new-a", name: "a.after.png" } }, { ...file("b.after.png"), picture: { id: "new-b", name: "b.after.png" } }];
    const next = place(zoned, null, again);
    expect(names(next.work)).toEqual([["a", "a.before.png", "new-a"], ["b", "b.before.png", "new-b"]]);
    expect(next.work.pairs[0].zones).toHaveLength(1);
  });
  it("one that arrives for a set finds the partner that was waiting", () => {
    const { work } = place(nothing, null, [file("a.before.png"), file("a.after.png"), file("b.before.png")]);
    expect(work.loose).toHaveLength(1);
    const next = place(work, null, [file("b.after.png")]);
    expect(names(next.work)).toEqual([["a", "a.before.png", "a.after.png"], ["b", "b.before.png", "b.after.png"]]);
    expect(next.work.loose).toEqual([]);
  });
  it("two folders that are chosen one after the other become pairs", () => {
    const from = (side: "a" | "b", ...paths: string[]): Arrival[] => paths.map((path) => ({ ...file(path), side }));
    const first = place({ ...nothing, sample: true }, "x", from("a", "monday/home.png", "monday/cart.png"));
    expect(first.work.pairs).toEqual([]);
    expect(first.work.loose.map(({ side }) => side)).toEqual(["a", "a"]);
    const { work } = place(first.work, null, from("b", "friday/home.png", "friday/cart.png", "friday/new.png"));
    expect(names(work)).toEqual([["cart", "monday/cart.png", "friday/cart.png"], ["home", "monday/home.png", "friday/home.png"]]);
    expect(work.loose.map(({ path }) => path)).toEqual(["friday/new.png"]);
  });
  it("folders with names that say nothing are told apart by the age of their files", () => {
    const { work } = place(nothing, null, [...["home.png", "cart.png"].map((name) => file(`friday/${name}`, 200)), ...["home.png", "cart.png"].map((name) => file(`monday/${name}`, 100))]);
    expect(names(work)).toEqual([["cart", "monday/cart.png", "friday/cart.png"], ["home", "monday/home.png", "friday/home.png"]]);
    expect(work.pairs.map(labelsOf)).toEqual([{ a: "monday/cart.png", b: "friday/cart.png" }, { a: "monday/home.png", b: "friday/home.png" }]);
  });
  it("two versions of a logo with different endings stay two pairs, also when they come again", () => {
    const logos = (stamp: string) => ["before/logo.png", "before/logo.webp", "after/logo.png", "after/logo.webp"].map((path): Arrival => ({ ...file(path), picture: { id: `${stamp}${path}`, name: path.slice(path.indexOf("/") + 1) } }));
    const first = place(nothing, null, logos("1 "));
    expect(names(first.work)).toEqual([["logo.png", "1 before/logo.png", "1 after/logo.png"], ["logo.webp", "1 before/logo.webp", "1 after/logo.webp"]]);
    expect(names(place(first.work, null, logos("2 ")).work)).toEqual([["logo.png", "2 before/logo.png", "2 after/logo.png"], ["logo.webp", "2 before/logo.webp", "2 after/logo.webp"]]);
  });
  it("two for an empty table are a pair of their own, whatever they are called", () => {
    // This is how the home page hands them over: the set that was open does not swallow them.
    const { work, open } = place(nothing, null, [file("Checkout design.png", 100), file("localhost_3000.png", 200)]);
    expect(isSet(work)).toBe(false);
    expect(names(work)).toEqual([["localhost_3000", "Checkout design.png", "localhost_3000.png"]]);
    expect(open).toBe(work.pairs[0].id);
    // A blank table takes them the same way, or one after the other.
    const table = blank();
    expect(names(place(table, table.pairs[0].id, [file("x.png", 1), file("y.png", 2)]).work)).toEqual([["y", "x.png", "y.png"]]);
    const half = place(table, table.pairs[0].id, [file("x.png")]);
    expect(half).toMatchObject({ what: "filled", open: table.pairs[0].id });
    expect(names(half.work)).toEqual([["x", "x.png", undefined]]);
  });
  it("a set does not swallow what comes from the home page or from another app", () => {
    const set = place(nothing, null, ["a-old.png", "a-new.png", "b-old.png", "b-new.png"].map((path) => file(path))).work;
    const half = place(nothing, null, [file("home.png")]).work;
    expect([set, half, blank(), { ...set, sample: true }].map((work) => startsAnew(work, "home"))).toEqual([true, true, false, false]);
    expect([set, half, blank(), { ...set, sample: true }].map((work) => startsAnew(work, "outside"))).toEqual([true, false, false, false]);
    // Pictures that are opened in the editor join the work there.
    expect(startsAnew(set)).toBe(false);
  });
  it("one that is given a side goes there", () => {
    const { work, open } = place(nothing, null, [file("x.png"), file("y.png")]);
    expect(names(setSide(work, open, "a", { id: "z", name: "z.png" }).work)).toEqual([["y", "z", "y.png"]]);
    expect(names(setSide({ ...work, sample: true }, open, "b", { id: "z", name: "z.png" }).work)).toEqual([["z", undefined, "z"]]);
  });
});

describe("changing a set", () => {
  const { work } = place(nothing, null, [file("p.png"), file("q.png"), file("r.png")]);
  it("pairs two leftovers by hand", () => {
    const paired = pairUp(work, "p.png", "r.png");
    expect(names(paired)).toEqual([["r", "p.png", "r.png"]]);
    expect(paired.loose.map(({ id }) => id)).toEqual(["q.png"]);
    expect(pairUp(work, "p.png", "p.png")).toBe(work);
  });
  const pairs = place(nothing, null, ["a.before.png", "a.after.png", "b.before.png", "b.after.png"].map((path) => file(path))).work;
  it("takes a pair off the table, and leaves an empty one when it was the last", () => {
    const [first, second] = pairs.pairs;
    const left = removePair(pairs, first.id);
    expect(names(left)).toEqual([["b", "b.before.png", "b.after.png"]]);
    const none = removePair(left, second.id);
    expect(none.pairs).toMatchObject([{ a: null, b: null }]);
    expect([isEmpty(none), isEmpty(blank()), isEmpty({ ...pairs, sample: true }), isEmpty(left), isEmpty(work)]).toEqual([true, true, true, false, false]);
  });
  it("takes a pair apart, and does not put it together again by itself", () => {
    const apart = separate(pairs, pairs.pairs[0].id);
    expect(names(apart)).toEqual([["b", "b.before.png", "b.after.png"]]);
    expect(apart.loose).toMatchObject([{ id: "a.before.png", side: "a", path: "a.before.png" }, { id: "a.after.png", side: "b", path: "a.after.png" }]);
    const more = place(apart, null, [file("c.before.png"), file("c.after.png")]).work;
    expect(names(more).map(([name]) => name)).toEqual(["b", "c"]);
    expect(more.loose).toHaveLength(2);
    // By hand it can become a pair again.
    expect(names(pairUp(more, "a.before.png", "a.after.png")).map(([name]) => name)).toEqual(["a.after", "b", "c"]);
  });
  it("swaps all pairs at once, with those that wait for a partner", () => {
    const set = separate(pairs, pairs.pairs[1].id);
    const swapped = swapAll(set);
    expect(names(swapped)).toEqual([["a", "a.after.png", "a.before.png"]]);
    expect(swapped.loose.map(({ side }) => side)).toEqual(["b", "a"]);
    expect(swapAll(swapped)).toEqual(set);
  });
  it("puts a zone on every pair once", () => {
    const set = pairUp(pairUp(place(nothing, null, ["p", "q", "r", "s"].map((name) => file(`${name}.png`))).work, "p.png", "q.png"), "r.png", "s.png");
    const zone = zoneAround({ x: 0, y: 0, w: 10, h: 10 });
    const once = zoneEverywhere(set, zone);
    expect(once.pairs.map(({ zones }) => zones.length)).toEqual([1, 1]);
    expect(zoneEverywhere(once, zone).pairs.map(({ zones }) => zones.length)).toEqual([1, 1]);
  });
});

describe("one pair", () => {
  it("swaps its sides, and swapping twice changes nothing", () => {
    const { work } = place(nothing, null, [file("a.png"), file("b.png")]);
    const pair = { ...work.pairs[0], align: { ...work.pairs[0].align, x: -3, y: 2 }, zones: [{ id: "z", box: { x: 10, y: 10, w: 4, h: 4 } }] };
    const swapped = swap(pair);
    expect(swapped).toMatchObject({ a: pair.b, b: pair.a, align: { x: 3, y: -2 } });
    expect(swapped.zones[0].box).toEqual({ x: 13, y: 8, w: 4, h: 4 });
    expect(swap(swapped)).toEqual(pair);
  });
  it("moves zones along when rows are inserted, and back", () => {
    const bands = [{ a: 0, b: 0, rows: 50 }, { a: null, b: 50, rows: 24 }, { a: 50, b: 74, rows: 100 }];
    const zones = [{ id: "top", box: { x: 0, y: 10, w: 5, h: 5 } }, { id: "low", box: { x: 0, y: 80, w: 5, h: 5 } }];
    const moved = moveZones(zones, bands, true);
    expect(moved.map(({ box }) => box.y)).toEqual([10, 104]);
    expect(moveZones(moved, bands, false).map(({ box }) => box.y)).toEqual([10, 80]);
  });
  it("is named after the file", () => {
    expect(["a/b/home.before.png", "home", ".png"].map(stem)).toEqual(["home.before", "home", ".png"]);
    expect(defaults).toMatchObject({ tolerance: 5, measure: "eye", ignoreSoft: true, background: "white" });
  });
});
