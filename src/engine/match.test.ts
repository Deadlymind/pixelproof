import { describe, expect, it } from "vitest";
import { match, type Named } from "./match";

const files = (...paths: string[]): Named[] => paths.map((path) => ({ id: path, path }));
const inWords = (found: ReturnType<typeof match>) => found.pairs.map(({ name, a, b }) => `${name}: ${a} | ${b}`);
const pairs = (...paths: string[]) => inWords(match(files(...paths)));
/** The same, with the time at which each file was written. */
const timed = (times: Record<string, number>) => inWords(match(Object.entries(times).map(([path, at]) => ({ id: path, path, at }))));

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
    expect(pairs("site/v1.5/home.png", "site/v1.4/home.png")).toEqual(["site/home: site/v1.4/home.png | site/v1.5/home.png"]);
    expect(pairs("main/home.png", "feature-x/home.png")).toEqual(["home: main/home.png | feature-x/home.png"]);
    // A page that happens to be called "new" is no sign of a side.
    expect(pairs("monday/new.png", "monday/home.png", "friday/new.png", "friday/home.png")).toEqual(["home: friday/home.png | monday/home.png", "new: friday/new.png | monday/new.png"]);
  });
  it("puts the folder with the older files first when the names say nothing", () => {
    expect(timed({ "friday/home.png": 500, "friday/cart.png": 510, "monday/home.png": 100, "monday/cart.png": 120 })).toEqual(["cart: monday/cart.png | friday/cart.png", "home: monday/home.png | friday/home.png"]);
    expect(timed(Object.fromEntries(["home", "cart", "faq"].flatMap((page) => [[`${page}-dark.png`, 900], [`${page}-light.png`, 800]])))).toEqual(["cart: cart-light.png | cart-dark.png", "faq: faq-light.png | faq-dark.png", "home: home-light.png | home-dark.png"]);
    // Numbers count up, even if the files were copied in another order.
    expect(timed({ "1.4/home.png": 900, "1.5/home.png": 100 })).toEqual(["home: 1.4/home.png | 1.5/home.png"]);
    // A name that is known for a side is worth more than the time.
    expect(timed({ "before/home.png": 900, "after/home.png": 100 })).toEqual(["home: before/home.png | after/home.png"]);
  });
  it("believes the folder rather than the name of a page", () => {
    const pages = ["new-user", "main-page", "control-panel", "cart"];
    const found = match(files(...pages.flatMap((page) => [`shots/before/${page}.png`, `shots/after/${page}.png`])));
    expect(found.loose).toEqual([]);
    expect(inWords(found)).toEqual(["cart", "control-panel", "main-page", "new-user"].map((page) => `shots/${page}: shots/before/${page}.png | shots/after/${page}.png`));
    expect(pairs("before/home_before.png", "after/home_after.png")).toEqual(["home: before/home_before.png | after/home_after.png"]);
  });
  it("pairs equal endings, and tells the pairs apart by them", () => {
    expect(pairs("before/logo.png", "before/logo.webp", "after/logo.webp", "after/logo.png")).toEqual(["logo.png: before/logo.png | after/logo.png", "logo.webp: before/logo.webp | after/logo.webp"]);
    expect(pairs("before/user-list.png", "before/user_list.png", "after/user-list.png", "after/user_list.png")).toHaveLength(2);
    // With one picture on each side the ending does not matter.
    expect(pairs("before/logo.png", "after/logo.jpeg")).toEqual(["logo: before/logo.png | after/logo.jpeg"]);
    expect(match(files("before/logo.png", "before/logo.webp", "after/logo.webp"))).toMatchObject({ pairs: [{ name: "logo.webp" }], loose: [{ id: "before/logo.png", name: "logo.png", side: "a" }] });
  });
  it("knows the folders of test tools", () => {
    const cypress = match(files("diff/home.png", "base/home.png", "actual/home.png", "diff/cart.png", "base/cart.png", "actual/cart.png"));
    expect(inWords(cypress)).toEqual(["cart: base/cart.png | actual/cart.png", "home: base/home.png | actual/home.png"]);
    expect(cypress.skipped).toHaveLength(2);
    expect(pairs("bitmaps_reference/home_0.png", "bitmaps_reference/cart_0.png", "bitmaps_test/20261222-101500/home_0.png", "bitmaps_test/20261222-101500/cart_0.png")).toHaveLength(2);
    expect(pairs(...["home", "home-retry1"].flatMap((run) => ["expected", "actual", "diff"].map((kind) => `${run}/home-${kind}.png`)), "home/failed.png", "home-retry1/failed.png")).toEqual(["home-retry1/home: home-retry1/home-expected.png | home-retry1/home-actual.png", "home/home: home/home-expected.png | home/home-actual.png"]);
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
    expect(pairs("home.png", "home (1).png", "my cart.png", "my cart (1).png")).toEqual(["home: home.png | home (1).png", "my cart: my cart.png | my cart (1).png"]);
  });
  it("never takes two pages for two versions of one", () => {
    // Beginnings are no sign of a side: this compared a cart with a home page, three times.
    expect(pairs("home-v1.png", "home-v2.png", "home-v3.png", "cart-v1.png", "cart-v2.png", "cart-v3.png")).toEqual(["cart: cart-v1.png | cart-v2.png", "home: home-v1.png | home-v2.png"]);
    expect(pairs("green home.png", "blue home.png", "green cart.png", "blue cart.png")).toEqual([]);
    expect(pairs(...["home", "cart"].flatMap((page) => [390, 768, 1440].map((width) => `${page}-${width}.png`)))).toEqual([]);
    expect(pairs("IMG_0001.png", "IMG_0002.png", "IMG_0003.png", "IMG_0004.png")).toEqual([]);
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
