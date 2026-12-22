// The main journeys through PixelProof.
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Code, codeOf, roundOf } from "../src/game/round";
import { height, width } from "../src/scenes";
import { settle, shoot, sizes, watch } from "./site";

const code: Code = { scene: 0, seed: 20444 };
const pictures = (page: Page) => ({ before: page.getByRole("button", { name: /^Picture before/ }), after: page.getByRole("button", { name: /^Picture after/ }) });
/** Where a point of the drawing is on the page, seen from the corner of the picture. */
async function spot(picture: Locator, [x, y]: readonly [number, number]) {
  const box = await picture.boundingBox();
  if (!box) throw new Error("The picture is not on the page.");
  return { x: (x / width) * box.width, y: (y / height) * box.height };
}
async function deal(page: Page, wanted: Code) {
  await page.goto(`/#round-${codeOf(wanted)}`);
  await settle(page);
  await expect(page.getByRole("button", { name: "Show all seven" })).toBeEnabled();
  return roundOf(wanted).changes;
}

test.describe("spot the difference", () => {
  test("is played with the mouse until the engine helps out", async ({ page }) => {
    const problems = watch(page);
    const changes = await deal(page, code);
    const { before, after } = pictures(page);
    const said = page.getByRole("status").first();
    await expect(said).toHaveText("Tap what changed. The clock starts with your first move.");
    await after.click({ position: await spot(after, changes[0].at) });
    await expect(said).toHaveText(`${changes[0].says}. 6 to go.`);
    await before.click({ position: await spot(before, changes[1].at) });
    await expect(said).toHaveText(`${changes[1].says}. 5 to go.`);
    await before.click({ position: await spot(before, changes[1].at) });
    await expect(said).toHaveText("You have that one already.");
    await after.click({ position: { x: 3, y: 3 } });
    await expect(said).toHaveText("Nothing changed there. Three seconds added.");
    await shoot(page, "app-game-playing");
    // A double click shows the answer and does not run on into the next round, whose button is in the same place.
    await page.getByRole("button", { name: "Show all seven" }).dblclick();
    await expect(said).toHaveText(/^You found 2 of 7 in 0:\d\d\. The engine found all 7 in \d+ milliseconds\.$/);
    for (const { says } of changes) await expect(page.getByRole("listitem").filter({ hasText: says })).toBeVisible();
    await page.waitForTimeout(600);
    await shoot(page, "app-game-shown");
    await expect(page.getByRole("link", { name: "Open this pair in the editor" })).toHaveAttribute("href", "/editor/?sample=1-20444");
    await page.getByRole("button", { name: "Next round" }).click();
    await expect(page.getByRole("button", { name: "Show all seven" })).toBeVisible();
    expect(page.url()).toMatch(/#round-2-\d+$/);
    expect(problems).toEqual([]);
  });

  test("is played with the keyboard alone, and ends by itself", async ({ page }) => {
    const changes = await deal(page, { scene: 1, seed: 7 });
    const { after } = pictures(page);
    await after.focus();
    // The crosshair starts in the middle and moves 12 units with each press.
    const at = { x: width / 2, y: height / 2 };
    const go = async (key: string, back: string, now: number, to: number) => {
      const steps = Math.round((to - now) / 12);
      for (let step = 0; step < Math.abs(steps); step += 1) await page.keyboard.press(steps > 0 ? key : back);
      return now + steps * 12;
    };
    for (const change of changes) {
      at.x = Math.min(width - 4, await go("ArrowRight", "ArrowLeft", at.x, change.at[0]));
      at.y = Math.max(4, await go("ArrowDown", "ArrowUp", at.y, change.at[1]));
      await page.keyboard.press("Enter");
    }
    await expect(page.getByRole("status").first()).toHaveText(/^You found all 7 in \d+:\d\d\. The engine took \d+ milliseconds\.$/);
  });

  test("is played on a phone", async ({ browser }) => {
    const context = await browser.newContext({ viewport: sizes.phone, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const page = await context.newPage();
    const problems = watch(page);
    const changes = await deal(page, { scene: 2, seed: 31 });
    const { after } = pictures(page);
    for (const change of changes.slice(0, 3)) await after.tap({ position: await spot(after, change.at) });
    await expect(page.getByRole("status").first()).toHaveText(`${changes[2].says}. 4 to go.`);
    await shoot(page, "app-game-phone");
    await page.getByRole("button", { name: "Show all seven" }).tap();
    await page.waitForTimeout(600);
    await shoot(page, "app-game-phone-shown");
    await expect(page.getByRole("listitem").filter({ hasText: changes[6].says })).toBeAttached();
    expect(problems).toEqual([]);
    await context.close();
  });

  test("deals rounds with exactly seven areas", async ({ page }) => {
    for (let seed = 1; seed <= 9; seed += 1) {
      const wanted = { scene: seed % 3, seed: seed * 977 };
      await page.goto("about:blank");
      const changes = await deal(page, wanted);
      await page.getByRole("button", { name: "Show all seven" }).click();
      await expect(page.locator(".game-list li")).toHaveCount(7);
      for (const { says } of changes) await expect(page.locator(".game-list li").filter({ hasText: says })).toHaveCount(1);
    }
  });
});

test.describe("the rest of the home page", () => {
  test("shows one pair in five views", async ({ page }) => {
    const problems = watch(page);
    await page.goto("/");
    await settle(page);
    const ways = page.locator(".ways");
    await ways.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await ways.getByRole("slider", { name: "Split position" }).fill("30");
    await shoot(page, "app-ways-split");
    await ways.getByRole("radio", { name: "Overlay" }).check();
    await expect(ways.getByRole("status")).toHaveText(/^7 changed areas, \d\.\d\d%$/);
    await shoot(page, "app-ways-overlay");
    await ways.getByRole("radio", { name: "Difference" }).check();
    await expect(ways.getByRole("status")).toHaveText(/^7 changed areas, \d\.\d\d%$/);
    // The figures are the same as before, only the picture changes.
    await page.waitForTimeout(300);
    await shoot(page, "app-ways-difference");
    await ways.getByRole("slider", { name: "Tolerance" }).fill("100");
    await expect(ways.getByRole("status")).toHaveText("0 changed areas, 0.00%");
    expect(problems).toEqual([]);
  });

  test("finds a shift and undoes it", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    const pixel = page.locator(".pixel");
    await pixel.scrollIntoViewIfNeeded();
    await expect(pixel.getByText("The later screen sits 1 pixel lower.")).toBeVisible();
    await expect(pixel.locator("strong")).toHaveText(/^\d\d,\d{3}$/);
    await page.waitForTimeout(300);
    await shoot(page, "app-pixel");
    await pixel.getByRole("button", { name: "Find the shift" }).click();
    await expect(pixel.getByRole("status")).toHaveText(/^The two screens lie exactly on each other\. Found in \d+ milliseconds\.$/);
    await expect(pixel.locator("strong")).toHaveText("0");
    await pixel.getByRole("button", { name: "Move it somewhere else" }).click();
    await expect(pixel.locator("strong")).not.toHaveText("0");
    await pixel.getByRole("button", { name: "Find the shift" }).click();
    await expect(pixel.locator("strong")).toHaveText("0");
  });

  test("compares a wall of screens and sorts it", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    const grid = page.locator(".wall");
    await grid.scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 400);
    await expect(grid.getByRole("status")).toHaveText(/^24 pairs compared, 9 changed, 15 identical, \d+ milliseconds\.$/);
    await expect(grid.getByRole("listitem").first()).toHaveAttribute("data-changed", "true");
    await expect(grid.getByRole("listitem").nth(8)).toHaveAttribute("data-changed", "true");
    await expect(grid.getByRole("listitem").nth(9)).toHaveAttribute("data-changed", "false");
    await page.waitForTimeout(500);
    await shoot(page, "app-wall");
  });
});
