import { describe, expect, it } from "vitest";
import { match, type Named } from "./match";

const files = (...paths: string[]): Named[] => paths.map((path) => ({ id: path, path }));
const pairs = (...paths: string[]) => match(files(...paths)).pairs.map(({ name, a, b }) => `${name}: ${a} | ${b}`);

describe("finding partners by name", () => {
  it("reads words such as before and after, at either end and in any case", () => {
    expect(pairs("home.after.png", "home.before.png", "Settings Old.jpg", "settings new.webp")).toEqual(["home: home.before.png | home.after.png", "Settings: Settings Old.jpg | settings new.webp"]);
    expect(pairs("old_home.png", "new_home.png", "old_cart.png", "new_cart.png")).toEqual(["cart: old_cart.png | new_cart.png", "home: old_home.png | new_home.png"]);
    expect(pairs("A - menu.png", "B - menu.png")).toEqual(["menu: A - menu.png | B - menu.png"]);
  });
  it("knows that the live site comes before the staging one", () => {
    expect(pairs("staging home.png", "live home.png", "staging cart.png", "live cart.png")).toEqual(["cart: live cart.png | staging cart.png", "home: live home.png | staging home.png"]);
  });
  it("takes the pictures of a test run and leaves its own difference out", () => {
    const found = match(files("cart-1-actual.png", "cart-1-diff.png", "cart-1-expected.png"));
    expect(found.pairs).toEqual([{ name: "cart-1", a: "cart-1-expected.png", b: "cart-1-actual.png" }]);
    expect(found.skipped).toEqual(["cart-1-diff.png"]);
    expect(found.loose).toEqual([]);
  });
  it("matches two folders, whatever they are called", () => {
    expect(pairs("after/home.png", "before/home.png", "before/shop/cart.png", "after/shop/cart.png")).toEqual(["home: before/home.png | after/home.png", "shop/cart: before/shop/cart.png | after/shop/cart.png"]);
    expect(pairs("release 1.10/home.png", "release 1.9/home.png")).toEqual(["home: release 1.9/home.png | release 1.10/home.png"]);
    // A page that happens to be called "new" is no sign of a side.
    expect(pairs("monday/new.png", "monday/home.png", "friday/new.png", "friday/home.png")).toEqual(["home: friday/home.png | monday/home.png", "new: friday/new.png | monday/new.png"]);
  });
  it("lets the folders decide about a file that is only called a or b", () => {
    expect(pairs("old/a.png", "old/b.png", "new/b.png", "new/a.png")).toEqual(["a: old/a.png | new/a.png", "b: old/b.png | new/b.png"]);
    expect(pairs("new/home/before.png", "new/home/after.png")).toEqual(["new/home: new/home/before.png | new/home/after.png"]);
  });
  it("matches folders for each side further down", () => {
    expect(pairs("shots/before/home.png", "shots/after/home.png")).toEqual(["shots/home: shots/before/home.png | shots/after/home.png"]);
  });
  it("uses the sides it is given", () => {
    const given: Named[] = [
      { id: "1", path: "monday/home.png", side: "a" },
      { id: "2", path: "monday/new-user.png", side: "a" },
      { id: "3", path: "friday/home.png", side: "b" },
      { id: "4", path: "friday/new-user.png", side: "b" },
      { id: "5", path: "friday/extra.png", side: "b" },
    ];
    expect(match(given)).toEqual({
      pairs: [
        { name: "home", a: "1", b: "3" },
        { name: "new-user", a: "2", b: "4" },
      ],
      loose: [{ id: "5", side: "b", name: "extra" }],
      skipped: [],
    });
  });
  it("finds any two endings that split the names in halves", () => {
    expect(pairs("home-1.4.png", "home-1.5.png", "cart-1.4.png", "cart-1.5.png")).toEqual(["cart: cart-1.4.png | cart-1.5.png", "home: home-1.4.png | home-1.5.png"]);
    expect(pairs("green home.png", "blue home.png", "green cart.png", "blue cart.png", "green faq.png", "blue faq.png")).toEqual(["cart: blue cart.png | green cart.png", "faq: blue faq.png | green faq.png", "home: blue home.png | green home.png"]);
  });
  it("takes a name without any mark as the other half", () => {
    expect(pairs("home.png", "home-new.png")).toEqual(["home: home.png | home-new.png"]);
    expect(pairs("home.png", "home-old.png")).toEqual(["home: home-old.png | home.png"]);
  });
  it("keeps what has no partner, and a second copy", () => {
    const found = match(files("home.before.png", "home.after.png", "home (before).png", "cart.before.png", "about.png"));
    expect(found.pairs).toHaveLength(1);
    expect(found.loose).toEqual([
      { id: "home (before).png", side: "a", name: "home" },
      { id: "cart.before.png", side: "a", name: "cart" },
      { id: "about.png", side: null, name: "about" },
    ]);
  });
  it("has nothing to say about nothing", () => {
    expect(match([])).toEqual({ pairs: [], loose: [], skipped: [] });
    expect(match(files("one.png")).pairs).toEqual([]);
  });
});
