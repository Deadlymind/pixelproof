// Files that leave the workspace. Everything is made here, in the browser.
import { locale, plural, rtl, t } from "@/i18n";
import { Engine } from "../engine/client";
import { percent, type Result, shareOf } from "../engine/compare";
import type { Box } from "../engine/diff";
import { directionOf } from "../scenes/pen";
import { drawPlain, type Fields } from "./draw";
import { family, htmlReport, type Page } from "./html";
import { prove, release } from "./prove";
import { Told } from "./told";
import { typeface } from "./typeface";
import type { Shown } from "./useProof";
import { type View, viewNames } from "./views";
import { isWhole, type Pair, type Settings, type Work } from "./work";

const tooLarge = () => new Told(t("Could not export PNG. Try a smaller image."));
function sheet(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const c = canvas.getContext("2d", { alpha: false });
  if (!c) throw tooLarge();
  return [canvas, c];
}
const blobOf = (canvas: HTMLCanvasElement, type = "image/png", quality?: number): Promise<Blob> =>
  new Promise((give, refuse) => canvas.toBlob((blob) => (blob ? give(blob) : refuse(tooLarge())), type, quality));

const layersOf = ({ composed: { a, b, frame }, painted }: Pick<Shown, "composed" | "painted">) => ({ a, b, painted: painted?.canvas ?? null, width: frame.width, height: frame.height });

/** The picture in the view that is on screen, in full size. */
export function viewPicture(shown: Shown, view: View, share: number, marks: boolean, fields: Fields, pair: Pair): Promise<Blob> {
  const layers = layersOf(shown);
  const [canvas, c] = sheet(layers.width, layers.height);
  drawPlain(c, { view, share, layers, fields, areas: marks ? shown.result.areas : [], zones: marks ? pair.zones.map(({ box }) => box) : [] });
  return blobOf(canvas);
}

/** Digits that the typeface of the large figures has, for every language. */
export const western = (language: string): string => `${language}-u-nu-latn`;
/** How long the engine took. */
export const timeText = (ms: number, language: string): string => {
  const whole = Math.max(1, Math.round(ms));
  return plural(whole, "Compared in {total} millisecond.", "Compared in {total} milliseconds.", { total: whole.toLocaleString(language) });
};
export const countText = (pixels: number, language: string): string => plural(pixels, "{total} changed pixel", "{total} changed pixels", { total: pixels.toLocaleString(language) });
/** The same in few words, for a line under the number of areas. */
export const inShort = (pixels: number, language: string): string => plural(pixels, "{total} pixel", "{total} pixels", { total: pixels.toLocaleString(language) });
export const areasText = (result: Result): string => plural(result.areas.length + result.more, "{count} changed area", "{count} changed areas");
export const sizeText = ({ w, h }: Pick<Box, "w" | "h">, language: string): string => t("{width} × {height} px", { width: w.toLocaleString(language), height: h.toLocaleString(language) });

/** Before, after and difference side by side, each under its name. `difference` is the painted view. */
export function triptych(shown: Shown, marks: boolean, fields: Fields, pair: Pair): Promise<Blob> {
  const layers = layersOf(shown);
  const { width, height } = layers;
  const k = Math.max(1, width / 900);
  const gap = 28 * k;
  const head = 62 * k;
  const wide = width * 3 + gap * 4;
  // Browsers refuse canvases beyond this.
  const fit = Math.min(1, 16_000 / wide, 16_000 / (height + head + gap));
  const [canvas, c] = sheet(wide * fit, (height + head + gap) * fit);
  c.scale(fit, fit);
  c.fillStyle = "#ffffff";
  c.fillRect(0, 0, wide, height + head + gap);
  c.imageSmoothingQuality = "high";
  const columns = [
    { title: t("Before"), more: pair.a?.name ?? "", colour: "#007fa8", view: "split", share: 1 },
    { title: t("After"), more: pair.b?.name ?? "", colour: "#d6006c", view: "split", share: 0 },
    { title: t(viewNames.difference), more: `${percent(shown.result.changed, shown.result.compared, locale())}, ${areasText(shown.result)}`, colour: "#15151a", view: "difference", share: 0 },
  ] as const;
  columns.forEach(({ title, more, colour, view, share }, index) => {
    const x = gap + index * (width + gap);
    c.save();
    c.translate(x, 0);
    c.fillStyle = colour;
    c.fillRect(0, 22 * k, 20 * k, 20 * k);
    c.fillStyle = "#15151a";
    c.textBaseline = "alphabetic";
    c.textAlign = "left";
    c.direction = directionOf(title);
    c.font = `700 ${20 * k}px ${fields.type}`;
    c.fillText(title, 30 * k, 39 * k);
    const at = 30 * k + c.measureText(title).width + 12 * k;
    c.fillStyle = "#565a66";
    c.direction = directionOf(more);
    c.font = `450 ${17 * k}px ${fields.type}`;
    c.fillText(more, at, 39 * k, Math.max(1, width - at));
    c.translate(0, head);
    c.beginPath();
    c.rect(0, 0, width, height);
    c.clip();
    const on = marks && index === 2;
    drawPlain(c, { view, share, layers, fields, areas: on ? shown.result.areas : [], zones: on ? pair.zones.map(({ box }) => box) : [] });
    c.restore();
    c.strokeStyle = "#ced2d9";
    c.lineWidth = k;
    c.strokeRect(x - k / 2, head - k / 2, width + k, height + k);
  });
  return blobOf(canvas);
}

const address = (blob: Blob): Promise<string> =>
  new Promise((give, refuse) => {
    const reader = new FileReader();
    reader.onload = () => give(String(reader.result));
    reader.onerror = () => refuse(reader.error);
    reader.readAsDataURL(blob);
  });

export function settingsText({ tolerance, measure, ignoreSoft, join }: Settings): string {
  return [
    t("Tolerance {value}%.", { value: tolerance.toLocaleString(locale()) }),
    measure === "eye" ? t("Colours are compared as the eye sees them.") : t("Colours are compared by their largest channel."),
    ignoreSoft ? t("Soft edges are ignored.") : t("Soft edges count."),
    plural(join, "Changes up to {count} pixel apart form one area.", "Changes up to {count} pixels apart form one area."),
  ].join(" ");
}

/**
 * One HTML file with every pair that changed, with its pictures inside. The
 * pictures are compared again one after another, so only one is in memory.
 */
export async function reportPage(work: Work, tell: (done: number, all: number) => void): Promise<Blob> {
  const language = locale();
  const engine = new Engine();
  const whole = work.pairs.filter(isWhole);
  const found: Page["pairs"][number][] = [];
  const only = whole.length === 1 ? whole[0] : null;
  /** What the head says about a single pair. */
  let whatChanged = { figure: "", result: "" };
  const same: string[] = [];
  const broken: string[] = [];
  const add = async (pair: (typeof whole)[number]) => {
    const { composed, painted, result } = await prove(engine, pair, work.settings, "difference");
    try {
      if (!result.changed && !only) {
        same.push(pair.name);
        return;
      }
      // Larger than this only makes the file heavy.
      const scale = Math.min(1, 1800 / result.width);
      const shot = async (from: CanvasImageSource) => {
        const [canvas, c] = sheet(result.width * scale, result.height * scale);
        c.imageSmoothingQuality = "high";
        c.drawImage(from, 0, 0, canvas.width, canvas.height);
        return address(await blobOf(canvas, "image/webp", 0.9));
      };
      const figures = `${areasText(result)}. ${pixelsText(result)}`;
      found.push({
        name: only ? t("Before and after") : pair.name,
        share: only ? "" : percent(result.changed, result.compared, language),
        part: shareOf(result) / 100,
        figures: only ? t("{before} compared with {after}.", { before: pair.a.name, after: pair.b.name }) : figures,
        width: result.width,
        height: result.height,
        areas: result.areas.map((box) => ({ box, size: sizeText(box, language), more: `${countText(box.pixels, language)}, ${t("X {x}, Y {y}", { x: box.x.toLocaleString(language), y: box.y.toLocaleString(language) })}` })),
        zones: pair.zones.map(({ box }) => box),
        before: await shot(composed.a),
        after: await shot(composed.b),
        difference: await shot(painted ?? composed.b),
      });
      if (only) whatChanged = { figure: percent(result.changed, result.compared, western(language)), result: figures };
    } finally {
      release(composed);
    }
  };
  try {
    for (const [index, pair] of whole.entries()) {
      tell(index, whole.length);
      try {
        await add(pair);
      } catch (error) {
        // One bad pair must not cost the report of all the others. Alone it is all there is to say.
        if (only) throw error;
        broken.push(pair.name);
      }
    }
  } finally {
    engine.close();
  }
  tell(whole.length, whole.length);
  const pairs = found.sort((one, two) => two.part - one.part);
  const changed = setTitle(pairs.length, whole.length);
  // English without a country puts the month first, as in America. The site is written in British English.
  const date = new Date().toLocaleDateString(language === "en" ? "en-GB" : language, { dateStyle: "long" });
  return new Blob(
    [
      htmlReport({
        language,
        rtl: rtl(),
        title: only ? t("{name}: {share} changed", { name: only.name, share: whatChanged.figure }) : changed,
        heading: only ? only.name : plural(whole.length, "{count} pair of pictures", "{count} pairs of pictures"),
        ...(only ? whatChanged : { figure: String(pairs.length), result: changed }),
        font: await typeface(family),
        lead: t("Compared on {date}. Drag the edge on a picture to go from before to after. The numbered frames mark what changed.", { date }),
        pairs,
        lists: [
          { title: t("Identical"), names: same },
          { title: t("Without a partner"), names: work.loose.map(({ path }) => path) },
          { title: t("Not compared"), names: broken },
        ],
        words: { before: t("Before"), after: t("After"), split: t("Split"), difference: t("Difference"), view: t("View"), position: t("Split position"), areas: t("Areas"), settings: t("Settings"), settingsText: settingsText(work.settings), made: t("Made with") },
      }),
    ],
    { type: "text/html" },
  );
}

/** Words for the table that goes into a ticket. */
export const tableWords = () => ({
  columns: [t("Picture"), t("Changed"), t("Areas")] as const,
  row: (name: string, share: string) => t("{name}: {share} changed", { name, share }),
});
export const setTitle = (changed: number, all: number): string => plural(all, "{changed} of {count} picture changed", "{changed} of {count} pictures changed", { changed });
export const pixelsText = (result: Result): string => t("{changed} of {all} pixels changed.", { changed: result.changed.toLocaleString(locale()), all: result.compared.toLocaleString(locale()) });
