// Puts the invented screens on a canvas, before and after.
import { t } from "../i18n";
import { chart } from "./chart";
import { height, type Scene, width } from "./fogbell";
import { logbook } from "./logbook";
import { Pen } from "./pen";
import { exampleChanges, tonight } from "./tonight";
import { drawSmall, wall, wallHeight, wallScale, wallWidth } from "./wall";

export type { Change, Scene } from "./fogbell";
export { exampleChanges, height, wall, wallHeight, wallWidth, width };
export const scenes: readonly Scene[] = [tonight, logbook, chart];

/** The typeface of the page, for text on a canvas. Resolves when it has arrived, or when waiting would take too long. */
export async function lettering(): Promise<string> {
  const family = `${getComputedStyle(document.documentElement).getPropertyValue("--font-text").trim() || "system-ui"}, "Loadout Script", system-ui, sans-serif`;
  const arrived = document.fonts.load(`600 16px ${family}`, `Fogbell 0123 ${t("Tonight")} ${t("Remarks")}`);
  await Promise.race([arrived.catch(() => []), new Promise((resolve) => setTimeout(resolve, 2500))]);
  return family;
}

function put(canvas: HTMLCanvasElement, wide: number, tall: number, scale: number, family: string, draw: (pen: Pen) => void): void {
  canvas.width = Math.round(wide * scale);
  canvas.height = Math.round(tall * scale);
  // The pictures are read back pixel by pixel, which is slow from a graphics card.
  const c = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
  if (!c) throw new Error("This browser cannot draw on a canvas.");
  c.setTransform(scale, 0, 0, scale, 0, 0);
  draw(new Pen(c, family));
}

export function drawScene(canvas: HTMLCanvasElement, scene: Scene, changes: readonly string[], family: string, scale = 2): void {
  put(canvas, width, height, scale, family, (pen) => scene.draw(pen, (change) => changes.includes(change)));
}

export function drawWall(canvas: HTMLCanvasElement, index: number, after: boolean): void {
  put(canvas, wallWidth, wallHeight, wallScale, "system-ui", (pen) => drawSmall(pen, index, after));
}
