// Every kind of picture that the FAQ names, opened for real. All of them show the same flag: a yellow field on blue.
import { expect, test } from "@playwright/test";
import { png, type Sample } from "./samples";
import { settle, watch } from "./site";

const [width, height] = [64, 48];
const colourAt = (x: number, y: number): [number, number, number] => (x >= 16 && x < 48 && y >= 12 && y < 36 ? [255, 212, 0] : [0, 127, 168]);
const flag = (name: string): Sample => png(width, height, (x, y) => [...colourAt(x, y), 255], name);
const packed = (name: string, mimeType: string, content: string): Sample => ({ name, mimeType, buffer: Buffer.from(content, "base64") });
const drawn = (name: string, x: number): Sample => ({
  name,
  mimeType: "image/svg+xml",
  buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><path fill="#007fa8" d="M0 0h64v48H0z"/><path fill="#ffd400" d="M${x} 12h32v24h-32z"/></svg>`),
});
function bitmap(name: string): Sample {
  const buffer = Buffer.alloc(54 + width * height * 3);
  buffer.write("BM");
  buffer.writeUInt32LE(buffer.length, 2);
  buffer.writeUInt32LE(54, 10);
  buffer.writeUInt32LE(40, 14);
  buffer.writeInt32LE(width, 18);
  buffer.writeInt32LE(height, 22);
  buffer.writeUInt16LE(1, 26);
  buffer.writeUInt16LE(24, 28);
  // From the bottom row to the top, and blue before red.
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) buffer.set(colourAt(x, y).reverse(), 54 + ((height - 1 - y) * width + x) * 3);
  return { name, mimeType: "image/bmp", buffer };
}

const jpeg =
  "/9j/2wBDAAIBAQEBAQIBAQECAgICAgQDAgICAgUEBAMEBgUGBgYFBgYGBwkIBgcJBwYGCAsICQoKCgoKBggLDAsKDAkKCgr/2wBDAQICAgICAgUDAwUKBwYHCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgr/wAARCAAwAEADAREAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAAAAgJ/8QAGBABAAMBAAAAAAAAAAAAAAAAABlopuT/xAAXAQEBAQEAAAAAAAAAAAAAAAAACQgK/8QAGhEBAAIDAQAAAAAAAAAAAAAAAKTkGBllZv/aAAwDAQACEQMRAD8AndqhPMAAAAAAAABa0PdiMj1pk7GfMTajamH/AG41gh7sRkes2M+Ym1DD/txrBD3YjI9ZsZ8xNqGH/bjWCHuxGR6zYz5ibUMP+3GsIpU2YrAAAbWOZNagAABim6bEVwAAG1jmTWoAAAYpumxFcAABa0wld9dyJk65vTwrbamYHEk1yYSu+u5DXN6eFbMwOJJrkwld9dyGub08K2ZgcSTXJhK767kNc3p4VszA4kmuilTZisAAAAAAAAB//9k=";
const webp = "UklGRi4AAABXRUJQVlA4TCIAAAAvP8ALAA/wVer9H9T5jyWoaduAMX/SJTDuiP5PQAbCd+0B";
const avif =
  "AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAANZtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAACJpbG9jAAAAAERAAAEAAQAAAAAA+gABAAAAAAAAADgAAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABhdjAxAAAAAA5waXRtAAAAAAABAAAAVmlwcnAAAAA4aXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAEAAAAAwAAAAEHBpeGkAAAAAAwgICAAAABZpcG1hAAAAAAAAAAEAAQOBAgMAAABAbWRhdBIACgk4FX+9pAQ0GkAyKUSAkNKgADyAAQDUZ5IXpLN00oi4ACsaUvhd5Z7sZpLC0odPukcbATqA";
const gif = "R0lGODlhQAAwAIEAAExpcQB/qP/UAAAAACH5BAUAAAAALAAAAABAADAAAAJljI+py+0Po5y02ouz3rz7D4biSJbmiabqigjuC8fyDJP0jcd2ztN7D3z9gsAhkWc84pJK36jZY0J1z+myanWKsjcp15sFW8VTMtTcRCvVRzbRHYQXWfS6/Y7P6/f8vv8PGCi4UQAAOw==";

test("opens every kind of picture that the FAQ names, and tells an exact copy from a compressed one", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/editor/");
  await settle(page);
  await expect(page.locator(".studio")).toHaveAttribute("data-ready", "true");
  const exact = [packed("webp.after.webp", "image/webp", webp), packed("gif.after.gif", "image/gif", gif), bitmap("bitmap.after.bmp"), drawn("vector.after.svg", 16)];
  // These two look alike, but their colours are not quite those of the PNG.
  const pressed = [packed("jpeg.after.jpg", "image/jpeg", jpeg), packed("avif.after.avif", "image/avif", avif)];
  // The last one differs, or nobody would notice if all of them came out empty.
  const all = [...exact, ...pressed, drawn("moved.after.svg", 8)];
  await page.locator('.studio > input[type="file"]:not([data-folder])').setInputFiles(all.flatMap((after) => [flag(after.name.replace(/after\..+$/, "before.png")), after]));
  await expect(page.locator(".tiles > li")).toHaveCount(all.length);
  await expect(page.locator(".tiles > li[data-state=same] .tile-share")).toHaveText(exact.map(() => "Identical"));
  await expect(page.locator(".tiles > li[data-state=within] .tile-share")).toHaveText(pressed.map(() => /^Within tolerance, up to [0-4]\.\d%$/));
  await expect(page.locator(".tiles > li[data-state=changed]")).toHaveCount(1);
  await page.locator(".tiles > li[data-state=changed] .tile").click();
  await expect(page.getByRole("button", { name: /^After moved\.after\.svg/ })).toBeVisible();
  await expect(page.locator(".verdict").getByRole("status")).toContainText("384 of 3,072 pixels changed.");
  expect(problems).toEqual([]);
});

/** The same flag twice. What makes the difference is how long the second picture stays, which nobody sees in the first one. */
function animated(name: string, pause: number): Sample {
  const still = Buffer.from(gif, "base64");
  const next = Buffer.from(still.subarray(25, -1));
  next.writeUInt16LE(pause, 4);
  return { name, mimeType: "image/gif", buffer: Buffer.concat([still.subarray(0, -1), next, Buffer.from([0x3b])]) };
}

test("does not call two animations identical that only begin alike", async ({ page }) => {
  await page.goto("/editor/");
  await settle(page);
  await expect(page.locator(".studio")).toHaveAttribute("data-ready", "true");
  const field = page.locator('.studio > input[type="file"]:not([data-folder])');
  await field.setInputFiles([animated("busy.before.gif", 10), animated("busy.after.gif", 20), animated("calm.before.gif", 10), animated("calm.after.gif", 10)]);
  const share = (name: string) => page.locator(".tiles > li", { hasText: name }).locator(".tile-share");
  await expect(share("busy")).toHaveText("Only the first frames compared");
  await expect(share("calm")).toHaveText("Identical");
  await page.locator(".tile", { hasText: "busy" }).click();
  await expect(page.getByRole("heading", { name: "Nothing counts as changed" })).toBeVisible();
  await expect(page.getByText("The two files differ. Of an animation only the first picture is compared, and there is no difference in that one.")).toBeVisible();
  await page.getByRole("button", { name: "Next pair" }).click();
  await expect(page.getByRole("heading", { name: "Both pictures are the same in every pixel." })).toBeVisible();
});
