import { describe, expect, it } from "vitest";
import { compare, usual } from "../engine/compare";
import { Sheet } from "../engine/picture.fixture";
import { htmlReport, type Page } from "./html";
import { boundsOf, byChange, markdown, type Measured, record, setRecord } from "./report";
import { defaults, newPair } from "./work";

const size = { width: 40, height: 30 };
const measured = (name: string, w: number): Measured => {
  const a = new Sheet(size.width, size.height);
  const b = new Sheet(size.width, size.height).box(4, 6, w, 3, [0, 0, 0]);
  const pair = { ...newPair(name, { id: "a", name: `${name}.old.png` }, { id: "b", name: `${name}.new.png` }), zones: [{ id: "z", box: { x: 30, y: 20, w: 5, h: 5 } }] };
  const { result } = compare(a.data, b.data, size.width, size.height, { ...usual, zones: [{ x: 30, y: 20, w: 5, h: 5 }] });
  const slice = [{ from: 0, rows: 30, x: 0, y: 0 }];
  return { pair, result, composed: { scale: 1, sizes: { a: size, b: size }, frame: { ...size, a: slice, b: slice, added: [], outside: [] } } };
};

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
      ignoredZones: [{ number: 1, x: 30, y: 20, width: 5, height: 5, changedPixels: 0 }],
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
    expect(setRecord(set, { broken: ["x.png"], loose: [] }, defaults)).toMatchObject({ pairs: 3, changed: 2, identical: 1, notCompared: ["x.png"], results: [{ name: "c", images: ["c.old.png", "c.new.png"], changedPixels: 27 }, { name: "a|b" }, { name: "b", changedPercent: 0 }] });
  });
  it("becomes a table that no file name can break", () => {
    const text = markdown(set, { title: "2 of 3 pictures changed", columns: ["Picture", "Changed", "Areas"], same: "1 picture is identical." }, "en");
    expect(text.split("\n")).toEqual(["**2 of 3 pictures changed**", "", "| Picture | Changed | Areas |", "| --- | ---: | ---: |", "| c | 2.30% | 1 |", "| a\\|b | 0.51% | 1 |", "", "1 picture is identical."]);
    expect(markdown([measured("same", 0)], { title: "Identical", columns: ["", "", ""], same: "" }, "en")).toBe("**Identical**");
  });
});

describe("the page", () => {
  const words: Page["words"] = { before: "Before", after: "After", split: "Split", difference: "Difference", position: "Split position", settings: "Settings", settingsText: "Tolerance 5%", made: "Made with" };
  const pair: Page["pairs"][number] = { name: 'a"><script>alert(1)</script>', share: "1.24%", figures: "1 area", width: 200, height: 100, areas: [{ x: 50, y: 25, w: 20, h: 10, pixels: 9 }], zones: [{ x: 0, y: 0, w: 10, h: 10 }], before: "data:image/png;base64,AAAA", after: "data:image/png;base64,BBBB", difference: "data:image/png;base64,CCCC" };
  const page = htmlReport({ language: "en", rtl: false, title: "1 of 2 pictures changed", lead: "Compared on Friday.", pairs: [pair, { ...pair, name: "two" }], lists: [{ title: "Identical", names: ["<b>", "home"] }, { title: "Nothing", names: [] }], words });
  it("holds the pictures itself and loads nothing", () => {
    expect(page).toContain("data:image/png;base64,BBBB");
    expect([...page.matchAll(/(?:src|href)="(?!data:|#)([^"]*)"/g)].map((found) => found[1])).toEqual(["https://pixelproof.deadlymind.com/"]);
  });
  it("shows names as they are, whatever is in them", () => {
    expect(page).not.toContain("<script>alert");
    expect(page).toContain("a&#34;&#62;&#60;script&#62;alert(1)");
    expect(page).toContain("<p>&#60;b&#62;, home</p>");
    expect(page).not.toContain("Nothing");
  });
  it("puts the areas in their place at every size", () => {
    expect(page).toContain('<b style="left:25%;top:25%;width:10%;height:10%"><span>1</span></b>');
  });
});
