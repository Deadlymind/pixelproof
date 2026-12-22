// The pages around the tool: what they say has to be true, and what they offer has to work.
import { expect, test } from "@playwright/test";
import { png } from "./samples";
import { overflow, settle, shoot, sizes, watch } from "./site";

test("the guide shows how the engine thinks", async ({ page }) => {
  await page.goto("/guide/");
  await settle(page);
  await expect(page.locator(".trio figure")).toHaveCount(3);
  // Three changes on the lighthouse, nine letters, three words.
  await expect(page.locator(".trio text")).toHaveText(["1", "2", "3"]);
  await expect(page.locator(".guide-two text")).toHaveCount(12);
  await expect(page.locator(".guide-looks h3")).toHaveText(["Split", "Blend", "Overlay", "Difference", "Mask"]);
  await shoot(page, "app-guide-whole", true);
  await page.setViewportSize(sizes.phone);
  await settle(page);
  expect(await overflow(page)).toEqual([]);
  await shoot(page, "app-guide-phone", true);
});

test("the questions open with the keyboard and are there for search engines", async ({ page }) => {
  await page.goto("/faq/");
  await settle(page);
  const questions = page.locator(".question");
  const count = await questions.count();
  expect(count).toBeGreaterThan(6);
  const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? "");
  expect(data["@type"]).toBe("FAQPage");
  expect(data.mainEntity).toHaveLength(count);
  await expect(questions.nth(1).locator("p")).toBeHidden();
  await questions.nth(1).locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(questions.nth(1).locator("p")).toBeVisible();
  await shoot(page, "app-faq-whole", true);
  await page.setViewportSize(sizes.phone);
  await shoot(page, "app-faq-phone", true);
});

test("saved work is counted and can be cleared", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/privacy/");
  const saved = page.locator(".saved");
  await expect(saved).toContainText("Nothing is saved in this browser now.");
  await expect(saved.getByRole("button", { name: "Clear saved work" })).toBeDisabled();
  await page.goto("/editor/");
  await expect(page.locator(".studio")).toHaveAttribute("data-ready", "true");
  await page.locator('.studio > input[type="file"]:not([data-folder])').setInputFiles([png(80, 60, () => [255, 255, 255, 255], "one-before.png"), png(80, 60, () => [0, 0, 0, 255], "one-after.png")]);
  await expect(page.locator(".verdict").getByRole("status")).toContainText("1 changed area");
  await page.waitForTimeout(1500);
  await page.goto("/privacy/");
  await expect(saved).toContainText("Saved now: 2 pictures with their zones and settings");
  await settle(page);
  await shoot(page, "app-privacy-whole", true);
  await saved.getByRole("button", { name: "Clear saved work" }).click();
  await expect(saved).toContainText("This cannot be undone.");
  await saved.getByRole("button", { name: "Clear saved work" }).click();
  await expect(saved).toContainText("Nothing is saved in this browser now.");
  // The editor starts afresh, with its example.
  await page.goto("/editor/");
  await expect(page.getByRole("button", { name: /^Before tonight-1\.4\.png/ })).toBeVisible();
  expect(problems).toEqual([]);
});

test("an address that does not exist leads back", async ({ page }) => {
  await page.goto("/404.html");
  await settle(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
  await shoot(page, "app-lost");
  await page.getByRole("link", { name: "Open editor" }).click();
  await expect(page).toHaveURL(/\/editor\/$/);
});

for (const width of [320, 360]) {
  test(`every page fits a phone that is ${width} pixels wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 });
    for (const [name, address] of Object.entries({ home: "/", guide: "/guide/", faq: "/faq/", privacy: "/privacy/", editor: "/editor/", set: "/editor/?sample=set", lost: "/nowhere/" })) {
      await page.goto(address);
      await settle(page, 600);
      expect(await overflow(page), name).toEqual([]);
      if (width === 320) await shoot(page, `app-tiny-${name}`);
    }
  });
}
