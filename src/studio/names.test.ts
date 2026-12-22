import { describe, expect, it } from "vitest";
import { setDictionary } from "@/i18n";
import { labelsOf, nameIn } from "./names";

const picture = (path: string) => ({ id: path, name: path.split("/").at(-1) ?? "", path });

describe("what the two pictures of a pair are called", () => {
  it("is the name of the file when that tells them apart", () => {
    expect(labelsOf({ a: picture("shots/cart.old.png"), b: picture("shots/cart.new.png") })).toEqual({ a: "cart.old.png", b: "cart.new.png" });
  });
  it("starts with the folder in which they differ when it does not", () => {
    expect(labelsOf({ a: picture("shots/monday/cart.png"), b: picture("shots/friday/cart.png") })).toEqual({ a: "monday/cart.png", b: "friday/cart.png" });
    expect(labelsOf({ a: picture("before/shop/cart.png"), b: picture("after/shop/cart.png") })).toEqual({ a: "before/shop/cart.png", b: "after/shop/cart.png" });
    // One of them from a folder, the other one by itself.
    expect(labelsOf({ a: picture("monday/cart.png"), b: { id: "b", name: "cart.png" } })).toEqual({ a: "monday/cart.png", b: "cart.png" });
  });
  it("is the plain name when nothing else is known", () => {
    expect(labelsOf({ a: { id: "a", name: "cart.png" }, b: { id: "b", name: "cart.png" } })).toEqual({ a: "cart.png", b: "cart.png" });
    expect(labelsOf({ a: picture("monday/cart.png"), b: null })).toEqual({ a: "cart.png", b: "" });
  });
});

describe("a name inside a sentence", () => {
  it("keeps the order of its parts between Arabic words", () => {
    expect(nameIn("1.4/cart.png")).toBe("1.4/cart.png");
    setDictionary("ar", {});
    expect(nameIn("1.4/cart.png")).toBe("\u20681.4/cart.png\u2069");
    setDictionary("en", {});
  });
});
