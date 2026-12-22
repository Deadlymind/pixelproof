import { describe, expect, it } from "vitest";
import { unmoved } from "../engine/frame";
import { Sheet } from "../engine/picture.fixture";
import { judge } from "./judged.fixture";
import { byChange, markdown, type Measured, pairTitle, record, setRecord } from "./report";
import { figuresText, layingText, leftOutText, resultText, shortText, sizesText } from "./says";
import { reasonsOf, stateOf } from "./truth";
import { defaults } from "./work";

const even = (grey: number) => new Sheet(60, 40, [grey, grey, grey]);
const note = (width = 60, height = 40) => new Sheet(width, height).box(6, 6, 20, 5);
const zone = (x: number, y: number, w: number, h: number) => ({ zones: [{ id: "z", box: { x, y, w, h } }] });
/** Pairs that differ and in which nothing counts as changed, with what has to be said about them. */
const left: Record<string, [pair: Measured, short: string, long: string]> = {
  "one step of grey": [judge("step", even(120), even(121)), "Within tolerance, up to 0.4%", "2,400 pixels differ by up to 0.4%, which the tolerance allows."],
  "ten steps of grey": [judge("lighter", even(120), even(130)), "Within tolerance, up to 3.9%", "2,400 pixels differ by up to 3.9%, which the tolerance allows."],
  "a circle that moved by a third of a pixel": [
    judge("circle", new Sheet(60, 40).disc(30, 20, 12), new Sheet(60, 40).disc(30.3, 20, 12)),
    "Faint or on soft edges, up to 31.4%",
    "26 pixels differ by up to 4.7%, which the tolerance allows. 70 pixels differ, but they only smooth an edge.",
  ],
  "soft edges alone": [
    judge("edges", new Sheet(60, 40).disc(30, 20, 12), new Sheet(60, 40).disc(30.3, 20, 12), { settings: { tolerance: 0 } }),
    "Only on soft edges, up to 31.4%",
    "96 pixels differ, but they only smooth an edge.",
  ],
  "white where nothing was before": [judge("clear", note().hole(30, 10, 20, 20), note()), "Only the transparency differs", "400 pixels are not as transparent as before. On white that cannot be seen."],
  "a box under a zone": [judge("zoned", note(), note().box(40, 20, 9, 9), { pair: zone(38, 18, 14, 14) }), "Only in ignored zones", "81 pixels differ in ignored zones."],
  "a page that was moved back": [
    judge("moved", note(), note().moved(3, 5), { pair: { align: { ...unmoved, x: -3, y: -5 } } }),
    "Moved, not compared: 5 rows, 3 columns",
    "Without a counterpart after the move, and not compared: 5 rows, 3 columns.",
  ],
  "copies that nobody has counted": [judge("copies", note(), note(), { times: 4 }), "No difference at 25% of their size", "The pictures are too large for a browser. At 25% of their size it finds no difference."],
  "copies that differ at full size": [
    { ...judge("large", note(), note(), { times: 4 }), full: 1 },
    "Only at full size",
    "1 pixel differs at full size, but it is lost at 25%, the size they were compared at.",
  ],
  "animations that start alike": [
    { ...judge("spinner", note(), note()), beyond: ["frames"] },
    "Only the first frames compared",
    "The two files differ. Of an animation only the first picture is compared, and there is no difference in that one.",
  ],
  "colours that only the files tell apart": [
    { ...judge("deep", note(), note()), beyond: ["depth"] },
    "Only compared in 8 bits",
    "The two files differ, and they hold finer colours than a browser shows. There is no difference in the 8 bits that it compares.",
  ],
};
const same = judge("same", note(), note());

describe("the word identical", () => {
  it("is for two pictures without any difference", () => {
    expect(stateOf(same)).toBe("same");
    expect(shortText(same)).toBe("Identical");
    expect(resultText(same, "white")).toBe("Both pictures are the same in every pixel.");
    expect(record(same, defaults)).toMatchObject({ state: "identical", notCounted: [] });
    // Large ones earn it when they were counted at full size.
    expect(stateOf({ ...judge("large", note(), note(), { times: 4 }), full: 0 })).toBe("same");
  });
  for (const [what, [pair, short, long]] of Object.entries(left)) {
    it(`is not used for ${what}`, () => {
      expect(stateOf(pair)).toBe("within");
      expect(shortText(pair)).toBe(short);
      expect(resultText(pair, "white")).toBe(long);
      expect(reasonsOf(pair).length).toBeGreaterThan(0);
      const found = record(pair, defaults);
      expect(found).toMatchObject({ state: "within-tolerance", changedPixels: 0 });
      expect(found.notCounted.length).toBeGreaterThan(0);
      for (const text of [markdown([pair], defaults), pairTitle("x", pair), JSON.stringify(found)]) expect(text).not.toMatch(/identical|the same|nothing changed/i);
    });
  }
  it("counts only the pairs of a set that earn it", () => {
    const set = [...Object.values(left).map(([pair]) => pair), same];
    const text = markdown(set, defaults);
    expect(text).toContain("**0 of 12 pictures changed**");
    expect(text).toContain("1 picture is identical.");
    for (const [pair, short] of Object.values(left)) expect(text).toContain(`| ${pair.pair.name} | ${short} | 0 |`);
    expect(setRecord(set, { broken: [], loose: [] }, defaults)).toMatchObject({ pairs: 12, changed: 0, withinTolerance: 11, identical: 1 });
    // The strongest difference comes first, and what is identical last.
    expect(byChange(set).map(({ pair }) => pair.name).slice(0, 3)).toEqual(["circle", "edges", "lighter"]);
    expect(byChange(set).at(-1)).toBe(same);
  });
});

describe("a result", () => {
  it("says what was left out beside what counted", () => {
    const pair = judge("mixed", note().disc(45, 25, 8), note().disc(45.3, 25, 8).box(30, 2, 8, 6, [214, 0, 108]).box(6, 6, 2, 5, [8, 8, 8]), { pair: zone(20, 6, 6, 5) });
    expect(stateOf(pair)).toBe("changed");
    expect(figuresText(pair, "white")).toBe("1 changed area. 48 of 2,370 pixels changed. Left out: 50 on soft edges, 18 within the tolerance.");
    expect(record(pair, defaults)).toMatchObject({ state: "changed", softEdgePixels: 50, withinTolerancePixels: 18, notCounted: ["within-tolerance", "soft-edges"] });
    expect(leftOutText(same)).toBe("");
  });
  it("counts what only one of the two pictures has", () => {
    const taller = judge("taller", note(), note(60, 80));
    expect(taller.result).toMatchObject({ changed: 2400, compared: 4800, areas: [{ x: 0, y: 40, w: 60, h: 40 }] });
    expect(resultText(taller, "white")).toBe("2,400 of 4,800 pixels changed. The later picture has 40 more rows.");
    expect(sizesText(judge("narrow", note(), note(50, 39)).composed)).toBe("The later picture has 1 row fewer. The later picture has 10 columns fewer.");
  });
  it("counts a banner whose rows were lined up", () => {
    const page = (banner: number) => new Sheet(200, 200 + banner).text(10, 10, 180, 3).box(0, 50, 200, banner, [255, 212, 0]).text(10, 60 + banner, 180, 11, 21);
    const lined = judge("banner", page(0), page(24), { pair: { align: { ...unmoved, rows: true } } });
    expect(lined.result).toMatchObject({ changed: 24 * 200, areas: [{ x: 0, y: 50, w: 200, h: 24 }] });
    expect(layingText(lined.pair, lined)).toBe("The earlier picture is 200 × 200 px, the later one 200 × 224 px. The rows were lined up: 24 added, 0 removed.");
    expect(record(lined, defaults)).toMatchObject({ rowsLinedUp: true, rowsAdded: 24, rowsRemoved: 0, height: 224 });
  });
});

describe("what the report says about a pair", () => {
  const pair = judge("home", note(), note().moved(0, 5).box(40, 24, 9, 9).box(2, 30, 3, 3), { pair: { align: { ...unmoved, y: -5 }, ...zone(0, 20, 10, 10) } });
  it("names the move and the zones, and accounts for every pixel", () => {
    const { frame, compared } = { frame: pair.composed.frame, compared: pair.result.compared };
    expect(layingText(pair.pair, pair)).toBe("The later picture was moved: 5 px up. 1 ignored zone, 100 pixels.");
    expect(frame.width * frame.height - 5 * 60 - 100).toBe(compared);
    expect(record(pair, defaults)).toMatchObject({ offset: { x: 0, y: -5 }, rowsWithoutCounterpart: 5, ignoredZones: [{ x: 0, y: 20, width: 10, height: 10, differentPixels: 9 }], inIgnoredZonesPixels: 9 });
  });
  it("counts faint differences in a zone as well, the same number in both places", () => {
    const faint = judge("clock", note(), note().box(2, 2, 4, 4, [250, 250, 250]).box(6, 2, 2, 4), { pair: zone(0, 0, 10, 10) });
    expect(record(faint, defaults)).toMatchObject({ state: "within-tolerance", changedPixels: 0, ignoredZones: [{ differentPixels: 24 }], inIgnoredZonesPixels: 24 });
    expect(resultText(faint, "white")).toBe("24 pixels differ in ignored zones.");
  });
  it("is in the data of a set too", () => {
    const [found] = setRecord([pair], { broken: [], loose: [] }, defaults).results;
    expect(found).toMatchObject({ state: "changed", offset: { x: 0, y: -5 }, rowsWithoutCounterpart: 5, ignoredZones: [{ number: 1, width: 10, height: 10 }], images: [{ name: "home.old.png", width: 60, height: 40 }, { name: "home.new.png" }] });
  });
  it("measures in pixels of the files when copies were compared", () => {
    const large = judge("large", note(), note().box(40, 20, 1, 1, [255, 0, 0]), { times: 4, pair: zone(0, 0, 20, 20) });
    expect(large.result.areas).toMatchObject([{ x: 160, y: 80, w: 4, h: 4, pixels: 1 }]);
    expect(record(large, defaults)).toMatchObject({ scale: 0.25, width: 240, height: 160, changedBounds: { x: 160, y: 80, width: 4, height: 4 }, peakAt: { x: 162, y: 82 }, ignoredZones: [{ x: 0, y: 0, width: 20, height: 20 }], images: [{ originalWidth: 240, width: 240 }, {}] });
    expect(layingText(large.pair, large)).toBe("1 ignored zone, 400 pixels. Both pictures were made smaller, to 25% of their size, because they are too large for a browser.");
  });
});
