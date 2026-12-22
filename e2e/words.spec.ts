// Other languages need more room. German words in the tight places show whether they get it.
import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { overflow, settle, shoot, sizes } from "./site";

const german: Record<string, string> = JSON.parse(readFileSync("public/locales/de.json", "utf8"));

/** The wall on the home page moves into order by itself. A picture should not catch it half-way. */
async function wallAtRest(page: Page): Promise<void> {
  await expect(page.locator(".wall-grid > li[data-changed]")).toHaveCount(24);
  await page.waitForTimeout(500);
}

/** Words that are cut off: they need more room than their box has, and the box hides the rest. */
const cut = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("main button, main a, main h1, main h2, main label, main strong, main select, [role=tab] > span")]
      .filter((element) => element.offsetWidth > 1 && getComputedStyle(element).overflowX !== "visible" && element.scrollWidth > element.clientWidth + 1)
      .map((element) => element.textContent?.slice(0, 60)),
  );

/** Words that go on in the next line or stick out at the side, on buttons, labels and headings, and large figures that do. */
const broken = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    /** Whether a part of the element cuts off its words by itself, or hides them. */
    const cuts = (from: Element | null, element: Element) => {
      for (let part = from; part; part = part === element ? null : part.parentElement) {
        const { clipPath, overflowX } = getComputedStyle(part);
        if (clipPath !== "none" || overflowX !== "visible") return true;
      }
      return false;
    };
    for (const element of document.querySelectorAll<HTMLElement>("main :is(h1, h2, h3, button, label, .button, .figure)")) {
      // Names that are only read aloud.
      if (element.offsetWidth < 2) continue;
      const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const parts: DOMRect[] = [];
      const edge = element.getBoundingClientRect();
      for (let node = texts.nextNode(); node; node = texts.nextNode()) {
        if (node.parentElement?.closest(".unseen")) continue;
        for (const word of (node.nodeValue ?? "").matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(node, word.index);
          range.setEnd(node, word.index + word[0].length);
          const boxes = [...range.getClientRects()].filter((box) => box.width > 1);
          const tops = boxes.map((box) => box.top);
          if (tops.length && Math.max(...tops) - Math.min(...tops) > 4) found.push(word[0]);
          if (boxes.some((box) => box.left < edge.left - 1 || box.right > edge.right + 1) && !cuts(node.parentElement, element)) found.push(`${word[0]} sticks out`);
          parts.push(...boxes);
        }
      }
      // All parts of a figure stand beside each other, also a small unit at its foot.
      if (element.matches(".figure") && parts.length && Math.max(...parts.map((box) => box.top)) > Math.min(...parts.map((box) => box.bottom))) found.push(element.textContent ?? "");
    }
    return found;
  });

for (const [size, { width, height }] of Object.entries({ window: { width: 1280, height: 720 }, phone: sizes.phone, "small phone": { width: 360, height: 640 } })) {
  test(`long words find room in a ${size}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const [name, address, whole] of [["home", "/", true], ["editor", "/editor/", false], ["set", "/editor/?sample=set", false]] as const) {
      await page.goto(`${address}${address.includes("?") ? "&" : "?"}lang=de`);
      await settle(page, 900);
      if (name === "home") await wallAtRest(page);
      await expect(page.locator("html")).toHaveAttribute("lang", "de");
      await expect(page.getByRole("button", { name: german[{ home: "Show all seven", editor: "Download PNG", set: "Download report" }[name]] })).toBeVisible();
      expect(await overflow(page), name).toEqual([]);
      expect(await cut(page), name).toEqual([]);
      expect(await broken(page), name).toEqual([]);
      // The export stays as high as the bar it stands in.
      if (name !== "home") for (const button of await page.locator(".out > button").all()) expect((await button.boundingBox())?.height, name).toBeLessThanOrEqual(46);
      await shoot(page, `app-words-${name}-${size.replace(" ", "-")}`, whole);
    }
  });
}

test("every page is mirrored in Arabic", async ({ page }) => {
  for (const [name, address] of Object.entries({ home: "/", guide: "/guide/", faq: "/faq/", set: "/editor/?sample=set", lost: "/nowhere/" })) {
    for (const [size, viewport] of Object.entries({ window: { width: 1280, height: 720 }, phone: sizes.phone })) {
      await page.setViewportSize(viewport);
      await page.goto(`${address}${address.includes("?") ? "&" : "?"}lang=ar`);
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      await settle(page, 900);
      if (name === "home") await wallAtRest(page);
      expect(await overflow(page), `${name} in a ${size}`).toEqual([]);
      await shoot(page, `app-arabic-${name}-${size}`, name !== "set");
    }
  }
});
