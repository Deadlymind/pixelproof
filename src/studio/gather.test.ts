import { describe, expect, it } from "vitest";
import { fromField, imageEndings, isImage, isLossy } from "./gather";

describe("files that are opened", () => {
  it("are pictures by their type or by their ending, SVG among them", () => {
    expect(["home.png", "HOME.JPG", "logo.svg", "notes.txt", "trace.zip"].map((name) => isImage({ name, type: "" }))).toEqual([true, true, true, false, false]);
    expect(isImage({ name: "Pasted", type: "image/png" })).toBe(true);
    expect(imageEndings.split(",")).toContain(".svg");
  });
  it("leave specks when they are saved as JPEG, WebP or AVIF", () => {
    expect(["home.png", "home.jpg", "home.JPEG", "home.webp", "home.avif", "home.gif", "jpg.png"].map(isLossy)).toEqual([false, true, true, true, true, false, false]);
  });
  it("come without what a system leaves in folders", () => {
    const files = ["home.png", ".DS_Store", "Thumbs.db", "desktop.ini"].map((name) => new File([], name));
    expect(fromField(files).map(({ path }) => path)).toEqual(["home.png"]);
  });
});
