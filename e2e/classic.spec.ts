// What people leave in one design and look for in the other. Runs with both designs behind the real web server.
// The classic design stores the language and light or dark, and nothing else. Its pictures live as long as its page.
import { expect, type Page, test } from "@playwright/test";
import { button, home, listen, open, press, shows, stored } from "./both/steps";
import { png } from "./samples";

/** Two screenshots of 400 × 300 pixels. On the later one a box of 30 × 20 has changed. */
const cart = (["before", "after"] as const).map((side) =>
  png(400, 300, (x, y) => (side === "after" && x >= 100 && x < 130 && y >= 80 && y < 100 ? [214, 0, 108, 255] : [255, 255, 255, 255]), `cart.${side}.png`),
);
const language = (page: Page) => page.locator("header .ld-lang:not(.ld-design) select");
/** Everything in localStorage, also the two names that both designs share. */
const kept = (page: Page): Promise<Record<string, string>> => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));

/** Opens the pair in the classic editor. */
async function openThere(page: Page): Promise<void> {
  await page.locator('input[type="file"][aria-label="Image A"]').setInputFiles(cart);
  await expect(page.getByText("600 changed pixels")).toBeVisible();
  await expect(page.getByText("cart.before.png")).toBeVisible();
}
/** Opens the pair in the new editor, in any language. */
async function openHere(page: Page): Promise<void> {
  await expect(page.locator(".studio")).toHaveAttribute("data-ready", "true");
  await page.locator('.studio > input[type="file"]:not([data-folder])').setInputFiles(cart);
  await expect(page.locator(".areas > li")).toHaveCount(1);
}

test("the classic design finds the language and the theme as it left them, and has stored nothing else", async ({ page }) => {
  const faults = listen(page);
  const html = page.locator("html");
  await open(page, "/editor/", "classic");
  // Work, and every setting there is.
  await openThere(page);
  await page.getByLabel(/^Tolerance/).fill("40");
  await page.getByLabel("Alignment").selectOption("center");
  await page.getByLabel("Background").selectOption("black");
  await page.getByLabel("Zoom").selectOption("200");
  await page.getByRole("button", { name: "Mask", exact: true }).click();
  await page.getByRole("button", { name: "Toggle theme" }).click();
  await language(page).selectOption("fr");
  await expect(html).toHaveAttribute("lang", "fr");
  const left = { "loadout.language": "fr", theme: "dark" };
  expect(await kept(page)).toEqual(left);
  expect(await stored(page)).toEqual({});
  expect(await page.evaluate(async () => (await indexedDB.databases()).length)).toBe(0);

  // A whole trip through the new design: open a pair, come back to it, clear it away.
  const before = page.getByRole("button", { name: /^Avant cart\.before\.png/ });
  await open(page, "/editor/", "new");
  await expect(html).toHaveAttribute("lang", "fr");
  await expect(html).toHaveClass(/\bdark\b/);
  await openHere(page);
  await expect(before).toBeVisible();
  await expect.poll(async () => (await kept(page))["pixelproof.work"]).toBe("1");
  await page.reload();
  await expect(before).toBeVisible();
  expect(await kept(page)).toMatchObject(left);
  await open(page, "/privacy/", "new");
  await page.locator(".saved button").click();
  await page.locator(".saved .main").click();
  await expect(page.locator(".saved button")).toBeDisabled();
  expect(await kept(page)).toMatchObject(left);

  await open(page, "/editor/", "classic");
  await expect(html).toHaveAttribute("lang", "fr");
  await expect(html).toHaveClass(/\bdark\b/);
  expect(await kept(page)).toMatchObject(left);

  // Both designs mean the same by these two entries: what is chosen in the new one counts here, too.
  await press(page, "classic");
  await page.locator(".top-theme").click();
  await language(page).selectOption("de");
  await expect(html).toHaveAttribute("lang", "de");
  await press(page, "new");
  await expect(html).toHaveAttribute("lang", "de");
  await expect(html).not.toHaveClass(/\bdark\b/);
  expect(await kept(page)).toMatchObject({ "loadout.language": "de", theme: "light" });
  expect(faults).toEqual([]);
});

test("a comparison in the new design is still there after a visit to the classic one", async ({ page }) => {
  const faults = listen(page);
  const before = page.getByRole("button", { name: /^Before cart\.before\.png/ });
  const tolerance = page.getByRole("spinbutton", { name: "Tolerance" });
  await open(page, "/editor/", "new");
  await openHere(page);
  await tolerance.fill("20");
  // Straight on to the other design, without waiting until it is saved.
  await press(page, "new");
  await expect(page.getByText("Northline v1")).toBeVisible();
  await openThere(page);
  // The button would open a second tab now. Whoever uses the address leaves the pictures behind.
  await open(page, "/editor/", "new");
  await expect(before).toBeVisible();
  await expect(tolerance).toHaveValue("20");
  await expect(page.locator(".areas > li")).toHaveCount(1);
  expect(faults).toEqual([]);
});

test("pictures stay open in the classic design, and the new one opens beside them", async ({ page, context }) => {
  await open(page, "/editor/", "classic");
  // It does not store them, so the button must not lead away from the page.
  await openThere(page);
  await page.reload();
  await expect(page.getByText("Northline v1")).toBeVisible();
  await expect(page.getByText("cart.before.png")).toHaveCount(0);

  await openThere(page);
  const opened = context.waitForEvent("page");
  await button(page, "classic").filter({ visible: true }).first().click();
  const beside = await opened;
  await shows(beside, "new");
  expect(new URL(beside.url()).pathname).toBe("/editor/");
  await shows(page, "classic");
  await expect(page.getByText("600 changed pixels")).toBeVisible();
  await expect(page.getByText("cart.after.png")).toBeVisible();
});

test("a link to a round of the game opens that round, although the classic design has no game", async ({ page, browser }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/?look=new-kept#round-1-20444");
  await shows(page, "new");
  await page.getByRole("button", { name: "Show all seven" }).click();
  await page.getByRole("button", { name: "Copy a link to this round" }).click();
  await expect(page.getByText("Copied a link to this round")).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toBe(`${home}/?look=new#round-1-20444`);

  // Somebody who has never been here.
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  const friend = await context.newPage();
  await friend.goto(link);
  await shows(friend, "new");
  await expect(friend).toHaveURL(`${home}/#round-1-20444`);
  await friend.getByRole("button", { name: "Show all seven" }).click();
  await expect(friend.getByRole("link", { name: "Open this pair in the editor" })).toHaveAttribute("href", "/editor/?sample=1-20444");
  await context.close();
});
