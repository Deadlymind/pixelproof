import { describe, expect, it } from "vitest";
import { Sheet } from "./picture.fixture";
import { findShift } from "./shift";

const page = () => new Sheet(420, 300).box(0, 0, 420, 34, [20, 60, 80]).text(16, 52, 240, 14).box(280, 60, 120, 80, [240, 180, 60]).text(284, 160, 110, 8, 21);
const find = (a: Sheet, b: Sheet) => findShift(a.data, b.data, a.width, a.height);

describe("finding a shift", () => {
  it("finds a single pixel, in every direction", () => {
    for (const [x, y] of [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1]]) expect(find(page(), page().moved(x, y))).toMatchObject({ x, y });
  });
  it("finds a large move", () => {
    expect(find(page(), page().moved(-23, 61))).toMatchObject({ x: -23, y: 61 });
  });
  it("is not put off by real changes on the page", () => {
    const next = page().box(280, 60, 120, 80, [60, 160, 90]).text(16, 76, 200, 3, 99, [200, 30, 30]).moved(0, 3);
    const found = find(page(), next);
    expect(found).toMatchObject({ x: 0, y: 3 });
    expect(found?.after ?? 0).toBeGreaterThan(found?.before ?? 1);
  });
  it("keeps quiet when nothing moved, when only a part changed, and when the pages have nothing in common", () => {
    expect(find(page(), page())).toBeNull();
    expect(find(page(), page().text(16, 52, 240, 5, 3))).toBeNull();
    expect(find(page(), new Sheet(420, 300).text(10, 20, 390, 22, 1234))).toBeNull();
  });
  it("keeps quiet about empty and tiny pictures", () => {
    expect(find(new Sheet(200, 200), new Sheet(200, 200))).toBeNull();
    expect(find(new Sheet(4, 4), new Sheet(4, 4).box(1, 1, 1, 1))).toBeNull();
  });
});
