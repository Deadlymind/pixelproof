import { describe, expect, it } from "vitest";
import { setDictionary } from "@/i18n";
import { Sheet } from "../engine/picture.fixture";
import { htmlReport, type Page } from "./html";
import { judge } from "./judged.fixture";
import { boundsOf, byChange, markdown, noteText, record, setRecord } from "./report";
import { squares } from "./squares";
import { defaults } from "./work";

const measured = (name: string, w: number) => judge(name, new Sheet(40, 30), new Sheet(40, 30).box(4, 6, w, 3), { pair: { zones: [{ id: "z", box: { x: 30, y: 20, w: 5, h: 5 } }] } });

describe("the record of a pair", () => {
  it("holds every figure, with the names that scripts already know", () => {
    const found = record(measured("home", 5), defaults);
    expect(found).toMatchObject({
      name: "home",
      images: [
        { slot: "A", name: "home.old.png", originalWidth: 40, originalHeight: 30, width: 40, height: 30, x: 0, y: 0 },
        { slot: "B", name: "home.new.png" },
      ],
      width: 40,
      height: 30,
      alignment: "top-left",
      tolerance: 5,
      totalPixels: 1200,
      comparedPixels: 1175,
      changedPixels: 15,
      changedPercent: 1.2766,
      changedBounds: { x: 4, y: 6, width: 5, height: 3 },
      changedAreas: [{ number: 1, x: 4, y: 6, width: 5, height: 3, changedPixels: 15 }],
      ignoredZones: [{ number: 1, x: 30, y: 20, width: 5, height: 5, differentPixels: 0 }],
      maxChannelDelta: 255,
      peakAt: { x: 4, y: 6 },
    });
    expect(JSON.parse(JSON.stringify(found))).toEqual(found);
  });
  it("has no box around nothing", () => {
    expect(boundsOf([])).toBeNull();
    expect(record(measured("same", 0), defaults).changedBounds).toBeNull();
  });
});

describe("a set", () => {
  const set = [measured("b", 0), measured("a|b", 2), measured("c", 9)];
  it("starts with what changed most", () => {
    expect(byChange(set).map(({ pair }) => pair.name)).toEqual(["c", "a|b", "b"]);
    expect(setRecord(set, { broken: ["x.png"], loose: [] }, defaults)).toMatchObject({
      pairs: 3,
      changed: 2,
      withinTolerance: 0,
      identical: 1,
      notCompared: ["x.png"],
      results: [{ name: "c", state: "changed", images: [{ name: "c.old.png", width: 40, height: 30 }, { name: "c.new.png" }], changedPixels: 27, changedAreas: [{ number: 1, x: 4 }] }, { name: "a|b" }, { name: "b", state: "identical", changedPercent: 0 }],
    });
  });
  it("becomes a table that no file name can break", () => {
    expect(markdown(set, defaults).split("\n")).toEqual(["**2 of 3 pictures changed**", "", "| Picture | Changed | Areas |", "| --- | ---: | ---: |", "| c | 2.30% | 1 |", "| a\\|b | 0.51% | 1 |", "", "1 picture is identical."]);
  });
  it("becomes two lines when it is one pair", () => {
    expect(markdown([measured("a*b", 5)], defaults)).toBe("**a\\*b: 1.28% changed**\n\n1 changed area. 15 of 1,175 pixels changed. a\\*b.old.png compared with a\\*b.new.png. 1 ignored zone, 25 pixels.");
    expect(markdown([measured("same", 0)], defaults)).toBe("**same: Identical**\n\nBoth pictures are the same in every pixel. same.old.png compared with same.new.png. 1 ignored zone, 25 pixels.");
  });
  it("brings no invisible letters into a ticket", () => {
    setDictionary("ar", {});
    const [text, note] = [markdown([measured("home", 5)], defaults), noteText(measured("home", 5))];
    setDictionary("en", {});
    expect(note).toContain("\u2068home.old.png\u2069");
    expect(text).toContain("home.old.png");
    expect(text).not.toMatch(/[\u2066-\u2069]/);
  });
  it("tells two files with the same name apart by their folders", () => {
    const [a, b] = ["monday", "friday"].map((folder) => ({ id: folder, name: "cart.png", path: `${folder}/cart.png` }));
    const pair = judge("cart", new Sheet(4, 4), new Sheet(4, 4), { pair: { a, b } });
    expect(noteText(pair)).toBe("monday/cart.png compared with friday/cart.png.");
    expect(record(pair, defaults).images).toMatchObject([{ slot: "A", name: "cart.png", path: "monday/cart.png" }, { slot: "B", name: "cart.png", path: "friday/cart.png" }]);
  });
});

describe("the page", () => {
  const words: Page["words"] = { before: "Before", after: "After", split: "Split", difference: "Difference", view: "View", position: "Split position", areas: "Areas", settings: "Settings", settingsText: "Tolerance 5%", ignored: "Ignored", made: "Made with" };
  const pair: Page["pairs"][number] = { name: 'a"><script>alert(1)</script>', share: "1.24%", part: 0.0124, figures: "2 areas", note: "Moved <5> px up.", width: 200, height: 100, areas: [{ box: { x: 50, y: 25, w: 20, h: 10 }, size: "20 × 10 px", more: "9 changed pixels" }, { box: { x: 0, y: 0, w: 2, h: 2 }, size: "2 × 2 px", more: "<4>" }], zones: [{ x: 0, y: 0, w: 10, h: 10 }], before: "data:image/png;base64,AAAA", after: "data:image/png;base64,BBBB", difference: "data:image/png;base64,CCCC" };
  const head = { language: "en", rtl: false, title: "1 of 2 pictures changed", heading: "2 pairs of pictures", lead: "Compared on Friday.", figure: "1", result: "1 of 2 pictures changed", font: '@font-face{font-family:"Host Grotesk"}' };
  const page = htmlReport({ ...head, pairs: [pair, { ...pair, name: "two", part: 0.0031 }], lists: [{ title: "Identical", names: ["<b>", "home"] }, { title: "Nothing", names: [] }], words });
  it("holds the pictures itself and loads nothing", () => {
    expect(page).toContain("data:image/png;base64,BBBB");
    expect([...page.matchAll(/(?:src|href)="(?!data:|#)([^"]*)"/g)].map((found) => found[1])).toEqual(["https://pixelproof.deadlymind.com/?look=new"]);
  });
  it("shows names as they are, whatever is in them", () => {
    expect(page).not.toContain("<script>alert");
    expect(page).toContain("a&#34;&#62;&#60;script&#62;alert(1)");
    expect(page).toContain("<p><bdi>&#60;b&#62;</bdi>, <bdi>home</bdi></p>");
    expect(page).not.toContain("Nothing");
  });
  it("says how much changed beside each name, unless the head has said it", () => {
    expect(page).toContain("<h2><bdi>two</bdi><b>1.24%</b></h2>");
    expect(htmlReport({ ...head, pairs: [{ ...pair, name: "Before and after", share: "" }], lists: [], words })).toContain("<h2><bdi>Before and after</bdi></h2>");
  });
  it("brings its typeface along", () => {
    expect(page).toContain('<style>@font-face{font-family:"Host Grotesk"}');
    expect(page).toContain('font:16px/1.5 "Host Grotesk",');
  });
  it("puts the areas in their place at every size", () => {
    expect(page).toContain('<div class="mark" style="left:25%;top:25%;width:10%;height:10%"><b>1</b></div>');
    // The number of an area at the top goes below it, or it would be cut off.
    expect(page).toContain('<div class="mark low" style="left:0%;top:0%;width:1%;height:2%"><b>2</b></div>');
    expect(page).toContain("<li><b>2</b>2 × 2 px<span>&#60;4&#62;</span></li>");
  });
  it("says what was left out, and marks it on the picture", () => {
    expect(page).toContain("<p>2 areas</p><p>Moved &#60;5&#62; px up.</p>");
    expect(page).toContain('<div class="zone" style="left:0%;top:0%;width:5%;height:10%"><b>Ignored</b></div>');
    // At the lower rim the word stands above its zone.
    expect(htmlReport({ ...head, pairs: [{ ...pair, zones: [{ x: 0, y: 92, w: 10, h: 8 }] }], lists: [], words })).toContain('<div class="zone high"');
    expect(htmlReport({ ...head, pairs: [], lists: [{ title: "Within tolerance", names: ["a: up to 3.9%", "b: up to 1%"], lines: true }], words })).toContain("<h3>Within tolerance</h3><p>a: up to 3.9%<br>b: up to 1%</p>");
  });
  it("shows how the pairs compare", () => {
    expect([...page.matchAll(/--part:([\d.]+)/g)].map((found) => found[1])).toEqual(["1.0000", "0.2500"]);
  });
  it("draws its large figure from squares", () => {
    const count = (text: string) => squares(text).path.split("M").length - 1;
    expect(squares("1").width).toBe(5);
    expect(count("1")).toBe(10);
    expect(squares("0.45%").width).toBe(5 + 1 + 2 + 1 + 5 + 1 + 5 + 1 + 7);
    expect(count("0.45%")).toBe(count("0") + count(".") + count("4") + count("5") + count("%"));
    // A gap for what has no shape, such as the narrow space before a percent sign.
    expect(squares("8 %").width).toBe(5 + 1 + 1 + 1 + 7);
    expect(squares("").path).toBe("");
  });
});
