// The main journeys through the workspace.
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { type Download, expect, type Locator, type Page, test } from "@playwright/test";
import { png, type Sample } from "./samples";
import { overflow, report, settle, shoot, sizes, watch } from "./site";

type Colour = [number, number, number, number];
type Box = { x: number; y: number; w: number; h: number };
const within = ({ x, y, w, h }: Box, px: number, py: number) => px >= x && py >= y && px < x + w && py < y + h;
/** Uneven blocks of colour, so that a move can be recognised, on a sheet of paper. */
const pattern = (x: number, y: number): Colour => {
  if (x < 20 || y < 20 || x >= 380 || y >= 280) return [255, 255, 255, 255];
  const seed = Math.imul(Math.floor(x / 23) * 71 + Math.floor(y / 17) * 131 + 7, 2654435761) >>> 24;
  return [seed, (seed * 5) % 256, (seed * 11) % 256, 255];
};
const dot: Box = { x: 100, y: 80, w: 30, h: 20 };
/** 400 × 300 pixels, with some boxes painted over and all of it moved. */
const shot = (name: string, boxes: readonly Box[] = [], dx = 0, dy = 0): Sample => png(400, 300, (x, y) => (boxes.some((box) => within(box, x, y)) ? [214, 0, 108, 255] : pattern(x - dx, y - dy)), name);

const said = (page: Page) => page.locator(".verdict").getByRole("status");
const areas = (page: Page) => page.locator(".areas > li");
const field = (page: Page) => page.locator('.studio > input[type="file"]:not([data-folder])');
async function open(page: Page, address = "/editor/") {
  await page.goto(address);
  await settle(page);
  await expect(page.locator(".studio")).toHaveAttribute("data-ready", "true");
}
async function choose(page: Page, group: string, item: string) {
  await page.getByRole("button", { name: group, exact: true }).click();
  await page.locator(".menu:popover-open").getByRole("button", { name: item }).click();
}
async function bytesOf(download: Download): Promise<Buffer> {
  return readFileSync(await download.path());
}
async function dataOf(page: Page) {
  const [download] = await Promise.all([page.waitForEvent("download"), choose(page, "More ways to export", "Download data")]);
  return { name: download.suggestedFilename(), data: JSON.parse((await bytesOf(download)).toString()) };
}
/** Size and some pixels of a PNG, read by the browser. */
const pixelsOf = (page: Page, bytes: Buffer, spots: readonly [number, number][]) =>
  page.evaluate(
    async ({ data, wanted }) => {
      const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0))], { type: "image/png" }));
      const canvas = new OffscreenCanvas(picture.width, picture.height);
      const c = canvas.getContext("2d");
      c?.drawImage(picture, 0, 0);
      return { width: picture.width, height: picture.height, colours: wanted.map(([x, y]) => [...(c?.getImageData(x, y, 1, 1).data.slice(0, 3) ?? [])]) };
    },
    { data: bytes.toString("base64"), wanted: spots },
  );
/** How much of the page has moved without being asked: 0 is nothing, 0.1 is a lot. */
const moved = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((done) => {
        let sum = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) sum += entry.value;
        }).observe({ type: "layout-shift", buffered: true });
        setTimeout(() => done(sum), 100);
      }),
  );
const middle = async (element: Locator) => {
  const box = await element.boundingBox();
  if (!box) throw new Error("Not on the page.");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test("opens with an example: the areas can be stepped through, ignored, and brought back", async ({ page }) => {
  const problems = watch(page);
  await open(page);
  await expect(said(page)).toContainText("5 changed areas");
  await expect(areas(page)).toHaveCount(5);
  // How to begin stands above the example, and beside every other way in.
  await expect(page.locator(".begin")).toContainText("This is an example. Drop your two pictures here.");
  await expect(page.locator(".begin").getByRole("button", { name: "Open pictures" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open", exact: true })).toContainText("Open");
  await page.waitForTimeout(300);
  expect(await moved(page)).toBeLessThan(0.02);
  await shoot(page, "app-editor");
  await page.getByRole("button", { name: "More ways to export" }).click();
  await shoot(page, "app-editor-menu");
  await page.keyboard.press("Escape");
  await page.keyboard.press("n");
  await expect(areas(page).nth(0)).toHaveAttribute("data-on", "true");
  await page.keyboard.press("n");
  await page.keyboard.press("n");
  await page.keyboard.press("p");
  await expect(areas(page).nth(1)).toHaveAttribute("data-on", "true");
  await page.waitForTimeout(500);
  await shoot(page, "app-editor-area");
  await areas(page).nth(1).getByRole("button", { name: "Ignore this area" }).click();
  await expect(said(page)).toContainText("4 changed areas");
  await page.getByRole("tab", { name: "Zones" }).click();
  await expect(page.locator(".zone-list > li")).toHaveCount(2);
  await expect(page.locator(".zone-list > li").nth(1)).toContainText(/\d+ different pixels ignored/);
  await page.waitForTimeout(400);
  await shoot(page, "app-editor-zones");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(said(page)).toContainText("5 changed areas");
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(said(page)).toContainText("4 changed areas");
  // Without the zone on the clock there is one area more.
  await page.getByRole("button", { name: "Remove zone 1" }).click();
  await expect(said(page)).toContainText("5 changed areas");
  expect(problems).toEqual([]);
});

test("goes to an area with the edge of Split through its middle, and lets go of it one step at a time", async ({ page }) => {
  await open(page);
  await expect(areas(page)).toHaveCount(5);
  const { data } = await dataOf(page);
  const edge = page.getByRole("spinbutton", { name: "Split position" });
  for (const { x, width } of data.changedAreas) {
    await page.keyboard.press("n");
    await expect.poll(async () => Math.abs(Number(await edge.inputValue()) - ((x + width / 2) / data.width) * 100)).toBeLessThan(1);
  }
  // Escape closes an open menu, and only that.
  const chosen = page.locator(".areas > li[data-on]");
  await expect(chosen).toHaveCount(1);
  await page.getByRole("button", { name: "More ways to export" }).click();
  await expect(page.locator(".menu:popover-open")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".menu:popover-open")).toHaveCount(0);
  await expect(chosen).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(chosen).toHaveCount(0);
});

test("shows the pair in every view", async ({ page }) => {
  const problems = watch(page);
  await open(page);
  await expect(areas(page)).toHaveCount(5);
  // The middle of the stage looks different in every view.
  const { x, y } = await middle(page.locator(".stage"));
  const looks = [await page.screenshot({ clip: { x: x - 90, y: y - 60, width: 180, height: 120 } })];
  for (const [key, name] of [["2", "Blend"], ["3", "Overlay"], ["4", "Difference"], ["5", "Mask"]] as const) {
    await page.keyboard.press(key);
    await expect(page.getByRole("radio", { name })).toBeChecked();
    await page.waitForTimeout(300);
    await shoot(page, `app-editor-${name.toLowerCase()}`);
    const look = await page.screenshot({ clip: { x: x - 90, y: y - 60, width: 180, height: 120 } });
    expect(looks.some((other) => other.equals(look)), `${name} looks like another view`).toBe(false);
    looks.push(look);
  }
  await page.getByRole("radio", { name: "Split" }).check();
  await page.getByRole("slider", { name: "Split position" }).fill("25");
  await expect(page.getByRole("spinbutton", { name: "Split position" })).toHaveValue("25");
  await page.getByRole("tab", { name: "Settings" }).click();
  await shoot(page, "app-editor-settings");
  // Space turns a switch, although it shows the earlier picture everywhere else.
  const edges = page.getByRole("checkbox", { name: "Ignore soft edges" });
  await edges.focus();
  await page.keyboard.press("Space");
  await expect(edges).not.toBeChecked();
  await page.keyboard.press("Space");
  await expect(edges).toBeChecked();
  await page.getByRole("slider", { name: "Join areas closer than" }).fill("1");
  await expect(said(page)).toContainText(/^\d\d changed areas/);
  await page.getByRole("button", { name: "Back to the usual settings" }).click();
  await expect(said(page)).toContainText("5 changed areas");
  // A tolerance that forgives everything, and the way back from it.
  await page.getByRole("tab", { name: "Areas" }).click();
  await page.getByRole("spinbutton", { name: "Tolerance" }).fill("100");
  await expect(page.getByRole("heading", { name: "Nothing counts as changed" })).toBeVisible();
  await expect(said(page)).toContainText(/^Within tolerance, up to [\d.]+%/);
  await shoot(page, "app-editor-nothing");
  await page.getByRole("button", { name: "Count them" }).click();
  await expect(areas(page)).not.toHaveCount(0);
  expect(problems).toEqual([]);
});

test("finds the one box that changed between two files, and exports what it found", async ({ page }) => {
  const problems = watch(page);
  await open(page);
  await field(page).setInputFiles([shot("cart.after.png", [dot]), shot("cart.before.png")]);
  await expect(said(page)).toContainText("1 changed area");
  await expect(said(page)).toContainText("600 of 120,000 pixels changed.");
  await expect(page.getByRole("button", { name: /^Before cart\.before\.png/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^After cart\.after\.png/ })).toBeVisible();
  const { name, data } = await dataOf(page);
  expect(name).toBe("cart-comparison.json");
  expect(data).toMatchObject({ width: 400, height: 300, changedPixels: 600, changedPercent: 0.5, changedBounds: { x: 100, y: 80, width: 30, height: 20 }, changedAreas: [{ number: 1, x: 100, y: 80, width: 30, height: 20 }] });

  // The picture as it is on screen, in full size, without the marks.
  await page.getByRole("button", { name: "Hide the marks" }).click();
  const [split] = await Promise.all([page.waitForEvent("download"), page.keyboard.press("ControlOrMeta+s")]);
  expect(split.suggestedFilename()).toBe("cart-split.png");
  const spots: [number, number][] = [[110, 90], [300, 150], [5, 5]];
  const found = await pixelsOf(page, await bytesOf(split), spots);
  expect(found).toMatchObject({ width: 400, height: 300 });
  // Left of the edge is before: the box that was added does not show there.
  expect(found.colours).toEqual([pattern(110, 90).slice(0, 3), pattern(300, 150).slice(0, 3), [255, 255, 255]]);
  await page.getByRole("radio", { name: "Mask" }).check();
  const [mask] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PNG" }).click()]);
  expect(mask.suggestedFilename()).toBe("cart-mask.png");
  expect((await pixelsOf(page, await bytesOf(mask), spots)).colours).toEqual([[255, 255, 255], [0, 0, 0], [0, 0, 0]]);
  await expect(page.getByText("Saved cart-mask.png")).toBeVisible();

  const [three] = await Promise.all([page.waitForEvent("download"), choose(page, "More ways to export", "Before, after and difference")]);
  expect(three.suggestedFilename()).toBe("cart-before-after-difference.png");
  expect((await pixelsOf(page, await bytesOf(three), [])).width).toBeGreaterThan(1200);

  // A report about this pair alone.
  const [sheet] = await Promise.all([page.waitForEvent("download"), choose(page, "More ways to export", "Download report")]);
  expect(sheet.suggestedFilename()).toBe("cart-report.html");
  const alone = (await bytesOf(sheet)).toString("utf8");
  for (const words of ["<title>cart: 0.50% changed</title>", "<h1>cart</h1>", "1 changed area. 600 of 120,000 pixels changed.", "cart.before.png compared with cart.after.png."]) expect(alone).toContain(words);

  await choose(page, "More ways to export", "Copy as Markdown");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("**cart: 0.50% changed**\n\n1 changed area. 600 of 120,000 pixels changed. cart.before.png compared with cart.after.png.");
  expect(problems).toEqual([]);
});

/** Every question reaches the worker late. */
const slowly = (page: Page) =>
  page.addInitScript(() => {
    const Real = window.Worker;
    window.Worker = class extends Real {
      postMessage(message: unknown, options?: unknown) {
        setTimeout(() => super.postMessage(message, options as Transferable[]), 400);
      }
    };
  });

test("keeps everything in its place when the result arrives", async ({ page }) => {
  await slowly(page);
  const places = () => Promise.all([".stage", ".viewbar", ".verdict", ".tabs"].map((name) => page.locator(name).boundingBox()));
  for (const size of [{ width: 1280, height: 720 }, sizes.phone, { width: 375, height: 640 }]) {
    await page.setViewportSize(size);
    await page.goto("/editor/");
    await expect(said(page)).toHaveText("Comparing…");
    await page.evaluate(() => document.fonts.ready);
    const before = await places();
    await expect(said(page)).toContainText("5 changed areas");
    expect(await places(), `${size.width} wide`).toEqual(before);
  }
});

test("saves the view and the settings that belong together, however slow the engine is", async ({ page }) => {
  await slowly(page);
  await open(page);
  await field(page).setInputFiles([shot("cart.before.png"), shot("cart.after.png", [dot])]);
  await expect(said(page)).toContainText("1 changed area");
  await page.getByRole("button", { name: "Hide the marks" }).click();
  for (const [key, view, colour] of [["4", "difference", [214, 0, 108]], ["5", "mask", [255, 255, 255]]] as const) {
    await page.keyboard.press(key);
    const [file] = await Promise.all([page.waitForEvent("download"), page.keyboard.press("ControlOrMeta+s")]);
    expect(file.suggestedFilename()).toBe(`cart-${view}.png`);
    expect((await pixelsOf(page, await bytesOf(file), [[110, 90]])).colours[0]).toEqual(colour);
  }
  // The data name the tolerance that was compared with, and not the one that is still on its way.
  await page.getByRole("spinbutton", { name: "Tolerance" }).fill("100");
  const { data } = await dataOf(page);
  expect(data).toMatchObject(data.tolerance === 100 ? { changedPixels: 0 } : { tolerance: 5, changedPixels: 600 });
});

test("keeps the work until the next visit", async ({ page }) => {
  await open(page);
  await field(page).setInputFiles([shot("cart.before.png"), shot("cart.after.png", [dot])]);
  await expect(said(page)).toContainText("1 changed area");
  await areas(page).first().getByRole("button").first().click();
  await page.locator(".sheet").getByRole("button", { name: "Ignore this area" }).click();
  await expect(page.getByRole("heading", { name: "Nothing counts as changed" })).toBeVisible();
  await page.waitForTimeout(1200);
  await page.reload();
  await expect(page.locator(".studio")).toHaveAttribute("data-ready", "true");
  await expect(page.getByRole("button", { name: /^Before cart\.before\.png/ })).toBeVisible();
  await expect(said(page)).toContainText("Only in ignored zones");
  await expect(page.getByText("600 pixels differ in ignored zones.")).toBeVisible();
  await page.getByRole("button", { name: "Show the zones" }).click();
  await expect(page.locator(".zone-list > li")).toHaveCount(1);
  // The home page hands over a pair of its own. Undo brings the old work back.
  await open(page, "/editor/?sample=1-20444");
  await expect(said(page)).toContainText("7 changed areas");
  expect(page.url()).not.toContain("sample");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: /^Before cart\.before\.png/ })).toBeVisible();
});

test("keeps the work of two tabs, and the next visit offers both", async ({ page, context }) => {
  const [second, later] = [await context.newPage(), await context.newPage()];
  const problems = [page, second, later].map(watch);
  const before = (tab: Page, name: string) => tab.getByRole("button", { name: new RegExp(`^Before ${name}\\.before\\.png`) });
  await open(page);
  await open(second);
  // What a page changes in its first second does not count as the work of a person.
  await second.waitForTimeout(1000);
  for (const name of ["draft", "cart"]) {
    await field(page).setInputFiles([shot(`${name}.before.png`), shot(`${name}.after.png`, [dot])]);
    await expect(before(page, name)).toBeVisible();
    await expect(said(page)).toContainText("1 changed area");
  }
  await page.waitForTimeout(1200);
  await field(second).setInputFiles([shot("menu.before.png"), shot("menu.after.png", [dot, { x: 300, y: 200, w: 20, h: 20 }])]);
  await expect(said(second)).toContainText("2 changed areas");
  await second.waitForTimeout(1200);
  await page.close();
  await second.close();

  await later.clock.setSystemTime(Date.now() + 2 * 3_600_000);
  await open(later);
  await expect(before(later, "menu")).toBeVisible();
  await expect(said(later)).toContainText("2 changed areas");
  await expect(later.getByText("You also changed this in another tab. Here is the newer version.")).toBeVisible();
  await shoot(later, "app-editor-two-tabs");
  await later.getByRole("button", { name: "Show the other one" }).click();
  await expect(before(later, "cart")).toBeVisible();
  await expect(said(later)).toContainText("1 changed area");
  await later.getByRole("button", { name: "Switch back" }).click();
  await expect(before(later, "menu")).toBeVisible();
  await expect(said(later)).toContainText("2 changed areas");
  // The first two pictures belong to neither of them any more.
  await later.goto("/privacy/");
  await expect(later.locator(".saved")).toContainText("Saved now: 4 pictures with their zones and settings");
  expect(problems.flat()).toEqual([]);
});

test("offers to align a picture that has slipped", async ({ page }) => {
  await open(page);
  await field(page).setInputFiles([shot("menu-old.png"), shot("menu-new.png", [], 3, 2)]);
  await expect(page.getByText("The later picture sits 2 pixels lower and 3 pixels to the right.")).toBeVisible();
  await shoot(page, "app-editor-shift");
  await page.getByRole("button", { name: "Align the pictures" }).click();
  // What a move takes the counterpart from is named. Nobody has compared it.
  await expect(said(page)).toContainText("Moved, not compared: 2 rows, 3 columns");
  await expect(page.getByText("Without a counterpart after the move, and not compared: 2 rows, 3 columns.")).toBeVisible();
  await shoot(page, "app-editor-aligned");
  await page.getByRole("button", { name: "Move it back" }).click();
  await expect(said(page)).toContainText(/changed areas?/);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(said(page)).toContainText("Moved, not compared");
  await page.getByRole("tab", { name: "Settings" }).click();
  const right = page.getByRole("spinbutton", { name: "Right" });
  await expect(right).toHaveValue("-3");
  await expect(page.getByRole("spinbutton", { name: "Down" })).toHaveValue("-2");
  // Moved out of sight there is nothing to compare, and nobody claims that both are the same.
  await right.fill("99999");
  await page.getByRole("tab", { name: "Areas" }).click();
  await expect(page.getByRole("heading", { name: "Nothing is left to compare" })).toBeVisible();
  await expect(said(page)).toHaveText("Nothing is left to compare");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("heading", { name: "Nothing counts as changed" })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(said(page)).toContainText(/changed areas?/);
  await page.getByRole("button", { name: "Leave it" }).click();
  await expect(page.locator(".word")).toHaveCount(0);
});

test("lines up the rows below a banner that was added", async ({ page }) => {
  await open(page);
  const tall = (name: string, banner: number): Sample => png(300, 300 + banner, (x, y) => (y >= 60 && y < 60 + banner ? [255, 212, 0, 255] : pattern(x, y < 60 ? y : y - banner)), name);
  await field(page).setInputFiles([tall("page-old.png", 0), tall("page-new.png", 40)]);
  await expect(page.getByText("The later picture has 40 new rows. What is below them only moved.")).toBeVisible();
  await page.getByRole("button", { name: "Line up the rows" }).click();
  // It was one area before, too, only much larger.
  await expect(said(page)).toContainText("1 changed area");
  await expect(said(page)).toContainText("12,000 of 102,000 pixels changed.");
  const { data } = await dataOf(page);
  expect(data).toMatchObject({ rowsLinedUp: true, height: 340, changedAreas: [{ y: 60, height: 40 }] });
});

test("counts a banner that pushed the page down in a window of the same height", async ({ page }) => {
  await open(page);
  // The banner has words on it, and what it pushed out at the bottom is gone.
  const pane = (name: string, banner: number): Sample => png(400, 300, (x, y) => (y >= banner ? pattern(x, y - banner) : within({ x: 16, y: 12, w: 200, h: 14 }, x, y) ? [21, 21, 26, 255] : [255, 212, 0, 255]), name);
  await field(page).setInputFiles([pane("shop-old.png", 0), pane("shop-new.png", 40)]);
  await expect(page.getByText("The later picture has 40 new rows. It lost 40 others. What is below them only moved.")).toBeVisible();
  await page.getByRole("button", { name: "Line up the rows" }).click();
  await expect(said(page)).toContainText("2 changed areas");
  await expect(said(page)).toContainText("32,000 of 136,000 pixels changed.");
  await page.keyboard.press("n");
  await page.waitForTimeout(500);
  await shoot(page, "app-editor-banner");
});

test("the report says how a pair was laid and what was left out", async ({ page }) => {
  await open(page);
  await field(page).setInputFiles([shot("menu-old.png"), shot("menu-new.png", [dot, { x: 300, y: 200, w: 20, h: 20 }], 3, 2)]);
  await page.getByRole("button", { name: "Align the pictures" }).click();
  await expect(said(page)).toContainText("2 changed areas");
  await areas(page).first().getByRole("button").first().click();
  await page.keyboard.press("i");
  await expect(said(page)).toContainText("1 changed area");
  await expect(said(page)).toContainText("Left out: 600 in ignored zones.");
  const [sheet] = await Promise.all([page.waitForEvent("download"), choose(page, "More ways to export", "Download report")]);
  const html = (await bytesOf(sheet)).toString("utf8");
  for (const words of ["The later picture was moved: 2 px up, 3 px to the left.", "1 ignored zone, 1,064 pixels.", "Without a counterpart after the move, and not compared: 2 rows, 3 columns.", "<b>Ignored</b>"]) expect(html).toContain(words);
  const reader = await page.context().newPage();
  await reader.setContent(html);
  await shoot(reader, "app-report-laid", true);
  await reader.close();
});

test.describe("on a later visit", () => {
  test.use({ serviceWorkers: "allow" });
  test("compares beside the page and makes a report, also without a connection", async ({ page, context }) => {
    await open(page);
    await page.waitForFunction(() => document.documentElement.dataset.offline === "ready", undefined, { timeout: 50_000 });
    await context.setOffline(true);
    await open(page);
    await expect(areas(page)).toHaveCount(5);
    // If the worker had not started, the page would have ended it and done the work itself.
    expect(page.workers()).toHaveLength(1);
    await field(page).setInputFiles([shot("cart.before.png"), shot("cart.after.png", [dot])]);
    await expect(said(page)).toContainText("600 of 120,000 pixels changed.");
    const [download] = await Promise.all([page.waitForEvent("download"), choose(page, "More ways to export", "Download report")]);
    const html = (await bytesOf(download)).toString();
    expect(html).toContain("cart.before.png compared with cart.after.png.");
    expect(html).toContain("data:image/webp;base64,");
    // The typeface of the page is loaded for it from what the browser has kept.
    expect(html).toContain("@font-face{");
  });
});

test("compares on the page itself when its worker cannot start", async ({ page }) => {
  await page.addInitScript(() => {
    window.Worker = class {
      onerror: ((event: Event) => void) | null = null;
      onmessage = null;
      constructor() {
        setTimeout(() => this.onerror?.(new Event("error", { cancelable: true })), 50);
      }
      postMessage() {}
      terminate() {}
    } as unknown as typeof Worker;
  });
  await open(page);
  await expect(said(page)).toContainText("5 changed areas");
  await page.keyboard.press("4");
  await expect(page.getByRole("radio", { name: "Difference" })).toBeChecked();
  await page.getByRole("spinbutton", { name: "Tolerance" }).fill("100");
  await expect(said(page)).toContainText("Within tolerance, up to");
});

/** Two ways in which a browser runs out of memory, both only once. */
const shortages = {
  "in the worker": () => {
    const Real = window.Worker;
    let refused = 0;
    window.Worker = class extends Real {
      postMessage(message: { id: number; ask: { kind: string } }, options?: unknown) {
        if (message.ask.kind === "compare" && refused < 1) {
          refused += 1;
          this.onmessage?.(new MessageEvent("message", { data: { id: message.id, error: "Array buffer allocation failed" } }));
        } else super.postMessage(message, options as Transferable[]);
      }
    };
  },
  "for a canvas, which then stays empty": () => {
    const read = CanvasRenderingContext2D.prototype.getImageData;
    // The first canvas that anybody reads never held anything.
    let empty: CanvasRenderingContext2D | null = null;
    CanvasRenderingContext2D.prototype.getImageData = function (x: number, y: number, width: number, height: number) {
      const found = read.call(this, x, y, width, height);
      empty ??= this;
      if (empty === this) found.data.fill(0);
      return found;
    };
  },
};
for (const [where, shortage] of Object.entries(shortages)) {
  test(`says so when there is no memory ${where}, and tries again`, async ({ page }) => {
    await page.addInitScript(shortage);
    await open(page);
    await expect(page.getByRole("heading", { name: "The comparison stopped" })).toBeVisible();
    await expect(page.getByText("The pictures need more memory than this browser gives. Close other tabs or use smaller pictures.")).toBeVisible();
    await expect(said(page)).toHaveText("There is no result.");
    await expect(page.getByRole("button", { name: "Before tonight-1.4.png 1280 × 920 px" })).toBeVisible();
    await shoot(page, "app-editor-stopped");
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(said(page)).toContainText("5 changed areas");
    await expect(page.getByRole("heading", { name: "The comparison stopped" })).toHaveCount(0);
  });
}

test("takes one picture after the other, and says what is wrong with a file", async ({ page }) => {
  await open(page);
  await field(page).setInputFiles(shot("first.png"));
  await expect(page.getByRole("heading", { name: "Now the later picture" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Before first.png 400 × 300 px" })).toBeVisible();
  await expect(page.getByRole("button", { name: "After Choose a picture" })).toBeVisible();
  await page.waitForTimeout(300);
  await shoot(page, "app-editor-half");
  // Every way in offers all the kinds of pictures that can be opened.
  for (const input of await page.locator('input[type="file"]:not([data-folder])').all()) expect(await input.getAttribute("accept")).toContain(".svg");
  await page.locator('input[data-slot="b"]').setInputFiles({ name: "notes.png", mimeType: "image/png", buffer: Buffer.from("not a picture") });
  await expect(page.getByRole("heading", { name: "This picture could not be opened" })).toBeVisible();
  await expect(page.getByText("This browser cannot read the file. Save it as PNG, JPEG or WebP and open it again.")).toBeVisible();
  await shoot(page, "app-editor-broken");
  await page.locator('input[data-slot="b"]').setInputFiles(shot("second.png", [dot]));
  await expect(said(page)).toContainText("1 changed area");
  await page.getByRole("button", { name: "Swap before and after" }).click();
  await expect(page.getByRole("button", { name: /^Before second\.png/ })).toBeVisible();
  await expect(said(page)).toContainText("1 changed area");
});

test("ignores a change in the corner with a zone that ends where the picture ends", async ({ page }) => {
  await open(page);
  await field(page).setInputFiles([shot("logo.before.png"), shot("logo.after.png", [{ x: 0, y: 0, w: 30, h: 12 }])]);
  await expect(said(page)).toContainText("1 changed area");
  await areas(page).first().getByRole("button").first().click();
  await page.keyboard.press("i");
  await expect(said(page)).toContainText("Only in ignored zones");
  const { data } = await dataOf(page);
  expect(data).toMatchObject({ state: "within-tolerance", notCounted: ["ignored-zones"], changedPixels: 0, ignoredZones: [{ x: 0, y: 0, width: 34, height: 16, differentPixels: 360 }] });
});

test("ignores a zone that was drawn with the mouse, and moves it with the keyboard", async ({ page }) => {
  await open(page);
  await field(page).setInputFiles([shot("cart.before.png"), shot("cart.after.png", [dot, { x: 300, y: 200, w: 20, h: 20 }])]);
  await expect(said(page)).toContainText("2 changed areas");
  await page.getByRole("tab", { name: "Zones" }).click();
  await page.getByRole("button", { name: "Draw a zone" }).click();
  await shoot(page, "app-editor-drawing");
  // 400 × 300 pixels lie in the middle of the stage, as large as they fit.
  const stage = await page.locator(".stage").boundingBox();
  if (!stage) throw new Error("There is no stage.");
  const largest = Math.min((stage.width - 36) / 400, (stage.height - 36) / 300);
  const zoom = largest >= 2 ? Math.floor(largest) : largest;
  const at = (x: number, y: number) => [stage.x + stage.width / 2 + (x - 200) * zoom, stage.y + stage.height / 2 + (y - 150) * zoom] as const;
  await page.mouse.move(...at(95.5, 75.5));
  await page.mouse.down();
  await page.mouse.move(...at(120, 95), { steps: 4 });
  await page.mouse.move(...at(134.5, 104.5), { steps: 4 });
  await page.mouse.up();
  await expect(said(page)).toContainText("1 changed area");
  const row = page.locator(".zone-list > li").first();
  const left = row.getByRole("spinbutton", { name: "Left" });
  await expect(left).toHaveValue("95");
  await page.getByRole("button", { name: /^Ignored zone 1/ }).focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(left).toHaveValue("106");
  await expect(said(page)).toContainText("2 changed areas");
  await page.keyboard.press("Delete");
  await expect(page.locator(".zone-list > li")).toHaveCount(0);
  // Without a pointer a zone appears in the middle, ready for the arrow keys.
  await page.getByRole("button", { name: "Draw a zone" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".zone-list > li")).toHaveCount(1);
  await expect(page.getByRole("button", { name: /^Ignored zone 1/ })).toBeFocused();
  await page.getByRole("button", { name: "Remove zone 1" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".zone-list > li")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Draw a zone" })).toBeFocused();
  // Drawing can be called off again.
  await page.getByRole("button", { name: "Draw a zone" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator(".word")).toHaveCount(0);
  await expect(page.locator(".zone-list > li")).toHaveCount(0);
});

test("measures a pixel, zooms and moves with keys alone", async ({ page }) => {
  await open(page);
  await expect(areas(page)).toHaveCount(5);
  const zoom = page.locator(".zoom-now > span");
  const whole = await zoom.textContent();
  await page.locator(".stage").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("spinbutton", { name: "Split position" })).toHaveValue("49");
  for (let step = 0; step < 4; step += 1) await page.keyboard.press("=");
  await expect(zoom).not.toHaveText(whole ?? "");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("spinbutton", { name: "Split position" })).toHaveValue("49");
  await page.keyboard.press("0");
  await expect(zoom).toHaveText(whole ?? "");
  await page.getByRole("combobox", { name: "Zoom" }).selectOption("1600");
  await expect(zoom).toHaveText("1,600%");
  await page.waitForTimeout(300);
  const { x, y } = await middle(page.locator(".stage"));
  const readout = page.locator(".readout");
  // The figures follow the pointer, until a click holds them.
  await page.mouse.move(x + 20, y + 60);
  const place = await readout.locator(".readout-place").textContent();
  await page.mouse.move(x + 60, y + 60);
  await expect(readout.locator(".readout-place")).not.toHaveText(place ?? "");
  await page.mouse.click(x + 60, y + 60);
  await expect(readout).toContainText(/#[0-9A-F]{6}/);
  await expect(readout.getByRole("spinbutton", { name: "X" })).not.toHaveValue("0");
  await shoot(page, "app-editor-pixels");
  await page.keyboard.press("Escape");
  await expect(readout.getByRole("spinbutton")).toHaveCount(0);
  // The strongest difference is one click away.
  await page.getByRole("button", { name: /^Strongest difference/ }).click();
  await expect(readout).toContainText(/Difference [\d.]+%/);
  await expect(readout).not.toContainText("Difference 0%");
  await page.keyboard.press("Escape");
  // Held down, the space bar shows the earlier picture.
  await page.locator("body").press("0");
  await page.keyboard.down("Space");
  await expect(page.locator(".held")).toHaveText("Before");
  await page.keyboard.up("Space");
  await expect(page.locator(".held")).toHaveText("");
});

const set = (): Sample[] => ["cart", "home", "menu", "profile"].flatMap((name, index) => [shot(`${name}.before.png`), shot(`${name}.after.png`, index % 2 ? [] : [{ x: 60 + index * 40, y: 60, w: 20 * (index + 1), h: 30 }])]);

test("compares a set of files, opens one pair and comes back", async ({ page }) => {
  const problems = watch(page);
  await open(page);
  await field(page).setInputFiles([...set(), shot("extra.after.png"), shot("cart-diff.png")]);
  const status = page.locator(".overview").getByRole("status").first();
  await expect(status).toContainText("2 of 4 pictures changed");
  await expect(status).toContainText(/Compared in [\d,]+ milliseconds?\./);
  const tiles = page.locator(".tiles > li");
  await expect(tiles).toHaveCount(4);
  await expect(tiles.first()).toContainText("menu");
  await expect(page.getByRole("heading", { name: "Without a partner" })).toBeVisible();
  await expect(page.getByText("1 picture of a difference was left out.")).toBeVisible();
  await page.getByText("Identical 2").click();
  await expect(tiles).toHaveCount(2);
  await page.getByText("All 4").click();

  await tiles.first().locator(".tile").click();
  await expect(said(page)).toContainText("1 changed area");
  // From here on in the order of the overview: what changed most comes first.
  await expect(page.locator(".set-way")).toContainText("1 of 4");
  await page.keyboard.press("Shift+N");
  await expect(page.getByRole("button", { name: /^Before cart\.before\.png/ })).toBeVisible();
  await expect(said(page)).toContainText("1 changed area");
  await page.keyboard.press("Shift+N");
  await expect(page.getByRole("button", { name: /^Before home\.before\.png/ })).toBeVisible();
  await expect(said(page)).toContainText("Identical");
  await expect(page.getByRole("heading", { name: "Both pictures are the same in every pixel." })).toBeVisible();
  await page.getByRole("button", { name: "Previous pair" }).click();
  await expect(page.locator(".set-way")).toContainText("2 of 4");
  await page.goBack();
  await expect(tiles).toHaveCount(4);

  const [report] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download report" }).click()]);
  expect(report.suggestedFilename()).toBe("comparison-report.html");
  const html = (await bytesOf(report)).toString();
  expect(html).not.toMatch(/<(?:script|link|img)[^>]+(?:src|href)="https?:/);
  const reader = await page.context().newPage();
  const readerProblems = watch(reader);
  await reader.setContent(html);
  await expect(reader.locator("article")).toHaveCount(2);
  await expect(reader.locator("article").first()).toContainText("menu");
  await expect(reader.getByRole("heading", { level: 1 })).toHaveText("4 pairs of pictures");
  await expect(reader.locator(".result")).toHaveText("2 of 4 pictures changed");
  expect(await reader.evaluate(async () => (await document.fonts.load('600 16px "Host Grotesk"')).length)).toBe(1);
  await reader.locator("article").first().getByLabel("Difference").check();
  await expect(reader.locator("article").first().locator(".difference")).toBeVisible();
  // The edge on the second picture moves with the keyboard and with the mouse.
  const second = reader.locator("article").nth(1);
  const edge = () => second.locator(".stage").evaluate((stage) => Number(getComputedStyle(stage).getPropertyValue("--at")));
  await second.getByRole("slider", { name: "Split position" }).press("Home");
  expect(await edge()).toBe(0);
  const pair = await second.locator(".pair").boundingBox();
  if (!pair) throw new Error("There is no picture in the report.");
  await second.getByRole("slider", { name: "Split position" }).click({ position: { x: pair.width * 0.3, y: 60 } });
  expect(await edge()).toBeCloseTo(0.3, 1);
  await shoot(reader, "app-report", true);
  await reader.setViewportSize(sizes.phone);
  expect(await overflow(reader)).toEqual([]);
  await shoot(reader, "app-report-phone", true);
  expect(readerProblems).toEqual([]);
  await reader.close();

  await choose(page, "More ways to export", "Copy as Markdown");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("| menu | 1.50% | 1 |");
  expect(problems).toEqual([]);
});

test("matches two folders that are chosen one after the other", async ({ page }) => {
  const root = mkdtempSync(path.join(tmpdir(), "pixelproof-"));
  for (const [folder, boxes] of [["monday", []], ["friday", [dot]]] as const) {
    mkdirSync(path.join(root, folder));
    for (const name of ["cart.png", "home.png", "menu.png"]) writeFileSync(path.join(root, folder, name), shot(name, name === "home.png" ? boxes : []).buffer);
  }
  await open(page);
  await page.locator('input[data-folder="a"]').setInputFiles(path.join(root, "monday"));
  await expect(page.getByRole("heading", { name: "3 earlier pictures" })).toBeVisible();
  await page.waitForTimeout(300);
  await shoot(page, "app-set-one-side");
  await page.locator('input[data-folder="b"]').setInputFiles(path.join(root, "friday"));
  await expect(page.locator(".tiles > li")).toHaveCount(3);
  await expect(page.locator(".tiles > li").first()).toContainText("home");
  await expect(page.locator(".overview").getByRole("status").first()).toContainText("1 of 3 pictures changed");
  // Both files have one name, so their folders tell them apart.
  await expect(page.locator('.tiles > li').first().locator(".tile-files")).toContainText(/monday\/home\.png.*friday\/home\.png/);
  await page.locator(".tile").first().click();
  await expect(page.getByRole("button", { name: /^Before monday\/home\.png/ })).toBeVisible();
});

/** A disc with a smooth rim, black on white. */
const disc = (name: string, middleAt: number): Sample =>
  png(160, 120, (x, y) => {
    const grey = 255 * (1 - Math.min(1, Math.max(0, 40.5 - Math.hypot(x + 0.5 - middleAt, y + 0.5 - 60))));
    return [grey, grey, grey, 255];
  }, name);
const plain = (name: string, grey: number, height = 120): Sample => png(160, height, () => [grey, grey, grey, 255], name);
const paper = (name: string, clear = false): Sample => png(160, 120, (x, y) => (within({ x: 20, y: 20, w: 60, h: 12 }, x, y) ? [40, 44, 52, 255] : [255, 255, 255, clear && x >= 120 ? 0 : 255]), name);

test("calls only one of six pairs identical, and says why the others are not", async ({ page }) => {
  const problems = watch(page);
  await open(page);
  await field(page).setInputFiles([
    ...[plain("step.before.png", 120), plain("step.after.png", 121), plain("lighter.before.png", 120), plain("lighter.after.png", 130)],
    ...[disc("circle.before.png", 80), disc("circle.after.png", 80.3), paper("clear.before.png"), paper("clear.after.png", true)],
    ...[paper("same.before.png"), paper("same.after.png"), plain("longer.before.png", 255), plain("longer.after.png", 255, 240)],
  ]);
  const status = page.locator(".overview").getByRole("status").first();
  await expect(status).toContainText("1 of 6 pictures changed");
  await expect(status).toContainText(/Compared in/);
  const shares = page.locator(".tiles .tile-share");
  await expect(shares).toHaveText(["50.00%", /soft edges, up to [\d.]+%$/, "Within tolerance, up to 3.9%", "Within tolerance, up to 0.4%", "Only the transparency differs", "Identical"]);
  await shoot(page, "app-set-truth");
  await page.getByText("Within tolerance 4").click();
  await expect(page.locator(".tiles > li")).toHaveCount(4);
  await page.getByText("Identical 1").click();
  await expect(page.locator(".tile-name")).toHaveText(["same"]);

  const { data } = await dataOf(page);
  expect(data).toMatchObject({ pairs: 6, changed: 1, withinTolerance: 4, identical: 1 });
  expect(data.results.filter(({ state }: { state: string }) => state === "identical")).toHaveLength(1);
  await choose(page, "More ways to export", "Copy as Markdown");
  const table = await page.evaluate(() => navigator.clipboard.readText());
  for (const line of ["| longer | 50.00% | 1 |", "| lighter | Within tolerance, up to 3.9% | 0 |", "| clear | Only the transparency differs | 0 |", "1 picture is identical."]) expect(table).toContain(line);
  expect(table).not.toContain("| same |");
  const [sheet] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download report" }).click()]);
  const reader = await page.context().newPage();
  await reader.setContent((await bytesOf(sheet)).toString("utf8"));
  await expect(reader.locator("section", { has: reader.getByRole("heading", { name: "Identical" }) }).locator("p")).toHaveText("same");
  await expect(reader.locator("section", { has: reader.getByRole("heading", { name: "Within tolerance" }) })).toContainText("lighter: Within tolerance, up to 3.9%");
  await shoot(reader, "app-report-truth", true);
  await reader.close();

  // Alone, each of them says it in a sentence and offers a way to see it.
  await page.getByText("All 6").click();
  await page.locator(".tile", { hasText: "circle" }).click();
  await expect(said(page)).toContainText(/soft edges, up to/);
  await expect(page.getByText(/^\d+ pixels differ, but they only smooth an edge\.$/)).toBeVisible();
  await shoot(page, "app-editor-soft");
  await page.getByRole("button", { name: /^Count (?:them|every difference)$/ }).click();
  await expect(said(page)).toContainText(/changed areas?/);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(said(page)).toContainText(/soft edges, up to/);
  await page.getByRole("button", { name: "All pairs" }).click();
  await page.locator(".tile", { hasText: "clear" }).click();
  await expect(page.getByText("4,800 pixels are not as transparent as before. On white that cannot be seen.")).toBeVisible();
  await page.getByRole("button", { name: "Compare on black" }).click();
  await expect(said(page)).toContainText("4,800 of 19,200 pixels changed.");
  expect(problems).toEqual([]);
});

test("takes a set apart, turns it round and starts with an empty table", async ({ page }) => {
  await open(page);
  await field(page).setInputFiles(set());
  const tiles = page.locator(".tiles > li");
  await expect(tiles).toHaveCount(4);
  const more = async (name: string, item: string) => {
    // While results arrive the tiles are sorted anew, and one that moves closes its open menu.
    await expect(page.locator(".overview").getByRole("status").first()).toContainText("Compared in");
    await page.getByRole("button", { name: `More for ${name}` }).click();
    await page.locator(".menu:popover-open").getByRole("button", { name: item }).click();
  };
  const earlier = (name: string) => tiles.filter({ hasText: `${name}.before.png` }).locator('.tile-files > [data-side="a"]');
  await expect(earlier("cart")).toContainText("cart.before.png");
  await page.getByRole("button", { name: "Swap all" }).click();
  await expect(page.getByText("Before and after changed places in every pair.")).toBeVisible();
  for (const name of ["cart", "home", "menu", "profile"]) await expect(earlier(name)).toContainText(`${name}.after.png`);
  await more("cart", "Swap before and after");
  await expect(earlier("cart")).toContainText("cart.before.png");
  await more("home", "Separate the two");
  await expect(tiles).toHaveCount(3);
  await expect(page.locator(".loose li")).toHaveCount(2);
  await shoot(page, "app-set-apart", true);
  await more("menu", "Remove this pair");
  await expect(tiles).toHaveCount(2);
  await expect(page.getByText("menu was removed.")).toBeVisible();
  await page.locator(".k-toasts").getByRole("button", { name: "Undo" }).click();
  await expect(tiles).toHaveCount(3);
  // An empty table, and the set one step back.
  await choose(page, "Open", "New comparison");
  await expect(page.getByRole("button", { name: "Before Choose a picture" })).toBeVisible();
  await expect(page.getByRole("button", { name: "After Choose a picture" })).toBeVisible();
  await shoot(page, "app-editor-empty");
  await page.locator(".steps").getByRole("button", { name: "Undo" }).click();
  await expect(tiles).toHaveCount(3);
});

test("opens two pictures from the home page by themselves, although a set was on the table", async ({ page }) => {
  const problems = watch(page);
  await open(page);
  await field(page).setInputFiles(set());
  await expect(page.locator(".tiles > li")).toHaveCount(4);
  await page.waitForTimeout(1200);
  // Names that nobody can match, and then two that are in the set already.
  for (const [one, two] of [["Checkout design.png", "localhost_3000.png"], ["cart.before.png", "cart.after.png"]]) {
    await page.goto("/");
    await settle(page);
    await page.locator('.yours input[type="file"]').setInputFiles([shot(one), shot(two, [dot])]);
    await expect(page.locator(".studio")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
    await expect(said(page)).toContainText("600 of 120,000 pixels changed.");
    await expect(page.locator(".set-way")).toHaveCount(0);
    await expect(page.getByText("This is a new comparison. The earlier one is one step back.")).toBeVisible();
    await page.locator(".steps").getByRole("button", { name: "Undo" }).click();
    await expect(page.locator(".tiles > li")).toHaveCount(4);
    await page.waitForTimeout(1200);
  }
  expect(problems).toEqual([]);
});

test("offers the tolerance that clears the specks of a JPEG", async ({ page }) => {
  await open(page);
  // One page of words, saved by the browser as a PNG and as a JPEG.
  const [exact, lossy] = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(640, 420);
    const c = canvas.getContext("2d");
    if (!c) return [];
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, 640, 420);
    c.fillStyle = "#33373f";
    c.font = "17px sans-serif";
    for (let line = 0; line < 13; line += 1) c.fillText("Your order arrives on Thursday between nine and twelve.", 40 + (line % 3) * 24, 50 + line * 27);
    const saved = (["image/png", "image/jpeg"] as const).map(async (type) => {
      const bytes = new Uint8Array(await (await canvas.convertToBlob({ type, quality: 0.85 })).arrayBuffer());
      return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
    });
    return Promise.all(saved);
  });
  await field(page).setInputFiles([
    { name: "order.before.png", mimeType: "image/png", buffer: Buffer.from(exact, "base64") },
    { name: "order.after.jpg", mimeType: "image/jpeg", buffer: Buffer.from(lossy, "base64") },
  ]);
  await expect(said(page)).toContainText(/changed areas?/);
  await expect(page.locator(".specks")).toContainText("JPEG, WebP and AVIF leave faint specks around edges.");
  await shoot(page, "app-editor-specks");
  await page.getByRole("button", { name: /^Raise the tolerance to \d+%$/ }).click();
  await expect(said(page)).toContainText(/^Within tolerance, up to|^Faint or on soft edges, up to/);
  await expect(page.locator(".specks")).toHaveCount(0);
});

test("the tiles of a set change places once, when all pairs are compared, and not while somebody is busy with one", async ({ page }) => {
  // Every order that is on screen at some time.
  await page.addInitScript(() => {
    const orders: string[] = [];
    Object.assign(window, { orders });
    new MutationObserver(() => {
      const names = [...document.querySelectorAll(".tile-name")].map((one) => one.textContent).join();
      if (names && names !== orders.at(-1)) orders.push(names);
    }).observe(document, { subtree: true, childList: true });
  });
  const orders = () => page.evaluate(() => (window as unknown as { orders: string[] }).orders);
  await open(page, "/editor/?sample=set");
  const status = page.locator(".overview").getByRole("status").first();
  await expect(status).toContainText(/Compared in/);
  await page.waitForTimeout(400);
  const [byName, byChange, ...more] = await orders();
  expect(byName.split(",")).toHaveLength(24);
  expect(byChange.split(",").sort()).toEqual(byName.split(",").sort());
  expect(more).toEqual([]);
  // With the menu of a tile open, all pairs are compared again. The tile stays where it is.
  const first = page.locator(".tiles > li").first();
  await first.getByRole("button", { name: /^More for/ }).click();
  await expect(page.getByRole("button", { name: "Swap before and after" })).toBeVisible();
  await page.evaluate(() => {
    const slide = document.querySelector<HTMLInputElement>('.overview input[type="range"]');
    if (!slide) throw new Error("The tolerance is missing.");
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(slide, "60");
    slide.dispatchEvent(new Event("input", { bubbles: true }));
    slide.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(status).not.toContainText("9 of 24 pictures changed");
  await expect(status).toContainText(/Compared in/);
  expect(await orders()).toHaveLength(2);
  await expect(page.getByRole("button", { name: "Swap before and after" })).toBeVisible();
  // Once nobody is busy there any more, the order is that of the new results.
  await page.keyboard.press("Escape");
  await page.getByRole("combobox", { name: "Order of the pictures" }).focus();
  await expect.poll(async () => (await orders()).length).toBe(3);
});

test("opens the wall of the home page as a set", async ({ page }) => {
  await open(page, "/editor/?sample=set");
  await expect(page.locator(".overview").getByRole("status").first()).toContainText("9 of 24 pictures changed");
  await expect(page.locator(".overview").getByRole("status").first()).toContainText(/Compared in/);
  await page.waitForTimeout(400);
  await shoot(page, "app-set");
  await shoot(page, "app-set-whole", true);
  await page.locator(".tile").first().click();
  await expect(said(page)).toContainText("1 changed area");
  await page.waitForTimeout(400);
  await shoot(page, "app-set-pair");
  // Only what changed, and from far down the page: the pair starts at the top, and the way back ends where it began.
  await page.getByRole("button", { name: "All pairs" }).click();
  await page.getByText("Changed 9").click();
  await expect(page.locator(".tiles > li")).toHaveCount(9);
  await page.setViewportSize({ width: 1000, height: 500 });
  await page.locator(".tile").last().scrollIntoViewIfNeeded();
  const from = await page.evaluate(() => window.scrollY);
  expect(from).toBeGreaterThan(100);
  await page.locator(".tile").last().click();
  await expect(page.locator(".set-way")).toContainText("9 of 9");
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.goBack();
  await expect(page.locator(".tiles > li")).toHaveCount(9);
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - from)).toBeLessThan(4);
});

test("lets the page breathe while a large pair is compared", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  // Nine million pixels each, with one box of a difference.
  const large = (name: string, boxes: readonly Box[]) => png(3000, 3000, (x, y) => (boxes.some((box) => within(box, x, y)) ? [214, 0, 108, 255] : [(x >> 4) & 255, (y >> 4) & 255, ((x >> 7) ^ (y >> 7)) & 1 ? 220 : 90, 255]), name);
  const files = [large("wall-old.png", []), large("wall-new.png", [{ x: 2000, y: 1500, w: 200, h: 100 }])];
  await page.evaluate(() => {
    const beat = { last: performance.now(), longest: 0 };
    Object.assign(window, { beat });
    setInterval(() => {
      const now = performance.now();
      beat.longest = Math.max(beat.longest, now - beat.last);
      beat.last = now;
    }, 8);
  });
  await field(page).setInputFiles(files);
  await expect(said(page)).toContainText("20,000 of 9,000,000 pixels changed.", { timeout: 60_000 });
  const longest = await page.evaluate(() => (window as unknown as { beat: { longest: number } }).beat.longest);
  report("large-pair", { longest: Math.round(longest), said: await said(page).textContent() });
  expect(longest).toBeLessThan(1500);
});

test("names places in the pixels of the files when both are too large for a browser", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  // Eighteen million pixels are too many for a browser. One of them is red.
  const tall = (name: string, red: boolean) => png(4000, 4500, (x, y) => (red && x === 2000 && y === 175 ? [255, 0, 0, 255] : [255, 255, 255, 255]), name);
  await field(page).setInputFiles([tall("page-old.png", false), tall("page-new.png", true)]);
  await expect(said(page)).toContainText("1 changed area", { timeout: 60_000 });
  await expect(said(page)).toContainText("Both pictures were made smaller, to 94% of their size");
  const { data } = await dataOf(page);
  const [area] = data.changedAreas;
  // Places are those of the file, to within a pixel or two.
  for (const [found, right] of [[data.width, 4000], [data.height, 4500], [area.x, 2000], [area.y, 175], [data.peakAt.x, 2000], [data.peakAt.y, 175]]) expect(Math.abs(found - right)).toBeLessThanOrEqual(2);
  await expect(page.getByText(`One pixel at X ${data.peakAt.x}, Y ${data.peakAt.y}`)).toBeVisible();
  await shoot(page, "app-editor-large");
});

test("works on a phone", async ({ browser }) => {
  const context = await browser.newContext({ viewport: sizes.phone, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const problems = watch(page);
  await open(page);
  await expect(said(page)).toContainText("5 changed areas");
  expect(await overflow(page)).toEqual([]);
  expect(await moved(page)).toBeLessThan(0.02);
  // The list waits behind its handle and leaves the room to the picture.
  await expect(page.locator(".sheet")).toBeHidden();
  await shoot(page, "app-editor-phone");
  const save = page.getByRole("button", { name: "Download PNG" });
  await expect(save).toBeInViewport();
  const zoom = page.locator(".zoom-now > span");
  const whole = Number.parseInt((await zoom.textContent()) ?? "", 10);
  const alone = await page.locator(".stage").boundingBox();
  const handle = page.getByRole("button", { name: "Areas, zones and settings" });
  await expect(handle).toHaveAttribute("aria-expanded", "false");
  await handle.tap();
  await expect(handle).toHaveAttribute("aria-expanded", "true");
  // The first area with its two pictures can be seen right away.
  await expect(areas(page).first()).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Hide the marks" })).toBeVisible();
  expect(alone?.height ?? 0).toBeGreaterThan(((await page.locator(".stage").boundingBox())?.height ?? 0) + 80);
  await page.waitForTimeout(300);
  await shoot(page, "app-editor-phone-list");
  // Whoever chooses an area wants to see it: the list closes, and the picture goes there.
  await areas(page).nth(1).getByRole("button").tap();
  await expect(page.locator(".sheet")).toBeHidden();
  await expect(page.locator(".verdict-area")).toContainText("Area 2 of 5");
  await page.waitForTimeout(700);
  expect(Number.parseInt((await zoom.textContent()) ?? "", 10)).toBeGreaterThan(whole * 2);
  await shoot(page, "app-editor-phone-area");
  await page.locator(".verdict-steps").getByRole("button", { name: "Ignore this area" }).tap();
  await expect(said(page)).toContainText("4 changed areas");
  await page.locator(".steps").getByRole("button", { name: "Undo" }).tap();
  await expect(said(page)).toContainText("5 changed areas");
  await handle.tap();
  await page.getByRole("tab", { name: "Settings" }).tap();
  await expect(page.locator(".sheet")).toBeVisible();
  // The list was scrolled down to its second row. Every tab starts at its own top.
  await expect(page.getByRole("heading", { name: "What counts" })).toBeInViewport();
  await page.waitForTimeout(300);
  await shoot(page, "app-editor-phone-settings");
  await handle.tap();
  await expect(page.locator(".sheet")).toBeHidden();
  await page.getByRole("radio", { name: "Difference" }).check();
  await page.waitForTimeout(300);
  await shoot(page, "app-editor-phone-difference");
  await expect(save).toBeInViewport();
  const [download] = await Promise.all([page.waitForEvent("download"), save.tap()]);
  expect(download.suggestedFilename()).toBe("tonight-difference.png");
  // The message about it leaves the bar at the thumb free.
  await expect(page.getByText("Saved tonight-difference.png")).toBeVisible();
  await shoot(page, "app-editor-phone-saved");
  await page.getByRole("button", { name: "More ways to export" }).tap();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.waitForTimeout(200);
  await shoot(page, "app-editor-phone-menu");
  await page.keyboard.press("Escape");
  await open(page, "/editor/?sample=set");
  await expect(page.locator(".tiles > li")).toHaveCount(24);
  await expect(page.getByRole("button", { name: "Download report" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Download report" })).toBeInViewport();
  expect(await overflow(page)).toEqual([]);
  await shoot(page, "app-set-phone");
  expect(problems).toEqual([]);
  await context.close();
});

test("leaves the room to the picture on a small phone", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 640 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await open(page);
  await expect(said(page)).toContainText("5 changed areas");
  await expect(page.locator(".sheet")).toBeHidden();
  await shoot(page, "app-editor-small");
  await page.getByRole("button", { name: "Next area" }).tap();
  await expect(page.locator(".verdict-area")).toContainText("Area 1 of 5");
  await page.getByRole("button", { name: "Next area" }).tap();
  await expect(page.locator(".verdict-area")).toContainText("Area 2 of 5");
  await page.waitForTimeout(500);
  await shoot(page, "app-editor-small-area");
  await page.getByRole("button", { name: "Areas, zones and settings" }).tap();
  await expect(page.locator(".sheet")).toBeVisible();
  await expect(areas(page).nth(1)).toBeInViewport();
  await shoot(page, "app-editor-small-list");
  // The export stays in sight, also where the bars of the browser leave even less of the screen.
  for (const height of [640, 553]) {
    await page.setViewportSize({ width: 375, height });
    await expect(page.getByRole("button", { name: "Download PNG" }), `${height} high`).toBeInViewport({ ratio: 1 });
    const bar = await page.locator(".tools").boundingBox();
    expect((bar?.y ?? 0) + (bar?.height ?? 0), `${height} high`).toBeLessThan(height + 0.5);
  }
  await shoot(page, "app-editor-lowest");
  await context.close();
});

test("turns with the phone: what was found stands beside the picture then", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const problems = watch(page);
  for (const [width, height] of [[667, 375], [932, 430], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await open(page);
    await expect(said(page)).toContainText("5 changed areas");
    await page.waitForTimeout(300);
    expect(await overflow(page), `${width} wide`).toEqual([]);
    for (const part of [".tools", ".stage", ".viewbar", ".verdict", ".tabs"]) await expect(page.locator(part), `${width} wide: ${part}`).toBeInViewport({ ratio: 1 });
    // Only the header, the names and the views take something from its height.
    expect((await page.locator(".stage").boundingBox())?.height ?? 0, `${width} wide`).toBeGreaterThan(height - 146);
    await shoot(page, `app-editor-side-${width}`);
  }
  // The list is open without being asked for, and stays.
  await areas(page).nth(1).getByRole("button").first().tap();
  await expect(page.locator(".verdict-area")).toContainText("Area 2 of 5");
  await expect(page.locator(".sheet")).toBeVisible();
  await page.waitForTimeout(700);
  await shoot(page, "app-editor-side-area");
  await page.getByRole("tab", { name: "Settings" }).tap();
  await expect(page.getByRole("heading", { name: "What counts" })).toBeInViewport();
  await page.getByRole("radio", { name: "Blend" }).check();
  await expect(page.getByRole("slider", { name: "Blend position" })).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".viewbar")).toBeInViewport({ ratio: 1 });
  await page.waitForTimeout(300);
  await shoot(page, "app-editor-side-settings");
  await open(page, "/editor/?sample=set");
  await expect(page.locator(".tiles > li")).toHaveCount(24);
  await expect(page.getByRole("button", { name: "Download report" })).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".overview").getByRole("status").first()).toContainText("9 of 24 pictures changed");
  expect(await overflow(page)).toEqual([]);
  await shoot(page, "app-set-side");
  await page.locator(".tiles > li").first().getByRole("button").first().tap();
  await expect(page.getByRole("button", { name: "Next pair" })).toBeInViewport({ ratio: 1 });
  await expect(said(page)).toContainText(/changed area/);
  await page.waitForTimeout(300);
  expect(await overflow(page)).toEqual([]);
  await shoot(page, "app-set-pair-side");
  await choose(page, "Open", "New comparison");
  await expect(page.getByRole("button", { name: "Choose the later picture" })).toBeInViewport({ ratio: 1 });
  await page.waitForTimeout(300);
  await shoot(page, "app-editor-side-empty");
  expect(problems).toEqual([]);
  await context.close();
});

test("shows a screenshot of a phone as large as a phone can", async ({ browser }) => {
  const context = await browser.newContext({ viewport: sizes.phone, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await open(page);
  const screen = (name: string, boxes: readonly Box[] = []): Sample =>
    png(780, 1688, (x, y) => (boxes.some((box) => within(box, x, y)) ? [214, 0, 108, 255] : y < 120 ? [20, 60, 70, 255] : y % 88 < 30 && x > 60 && x < 640 - ((y / 88) % 5) * 60 ? [70, 76, 90, 255] : [255, 255, 255, 255]), name);
  await field(page).setInputFiles([screen("app.before.png"), screen("app.after.png", [{ x: 560, y: 1500, w: 160, h: 80 }])]);
  await expect(said(page)).toContainText("1 changed area");
  await expect(page.locator(".begin")).toHaveCount(0);
  await page.waitForTimeout(300);
  await shoot(page, "app-editor-phone-tall");
  // With the list open it was 120 pixels wide.
  const zoom = Number.parseInt((await page.locator(".zoom-now > span").textContent()) ?? "", 10) / 100;
  expect(780 * zoom).toBeGreaterThan(235);
  await context.close();
});

test("fits narrow and small windows", async ({ page }) => {
  for (const [width, height] of [[1024, 700], [768, 1024], [360, 640]]) {
    await page.setViewportSize({ width, height });
    await open(page);
    await expect(said(page)).toContainText("5 changed areas");
    await page.waitForTimeout(200);
    expect(await overflow(page), `${width} wide`).toEqual([]);
    await shoot(page, `app-editor-${width}`);
  }
});

test("reads from right to left and in long words", async ({ page }) => {
  for (const language of ["ar", "de"]) {
    await page.goto(`/editor/?lang=${language}`);
    await page.waitForFunction((wanted) => document.documentElement.lang === wanted, language);
    await settle(page);
    await expect(areas(page)).toHaveCount(5);
    // The round button between the two pictures covers none of their words.
    const button = await page.locator(".swap").boundingBox();
    for (const word of await page.locator(".slot strong, .slot-name").all()) {
      const box = await word.boundingBox();
      expect(!button || !box || box.x + box.width <= button.x || box.x >= button.x + button.width, language).toBe(true);
    }
    // The large figure begins where the words below it begin.
    const [figure, words] = [await page.locator(".verdict .figure").boundingBox(), await page.locator(".verdict-text").boundingBox()];
    const start = (box: typeof figure) => (language === "ar" ? (box?.x ?? 0) + (box?.width ?? 0) : (box?.x ?? 0));
    expect(Math.abs(start(figure) - start(words)), language).toBeLessThan(6);
    // The two arrows beside the list stay in one row.
    expect((await page.locator(".areas-steps").boundingBox())?.height, language).toBeLessThan(48);
    await shoot(page, `app-editor-${language}`);
  }
});
