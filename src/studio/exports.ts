// Files that leave the workspace. Everything is made here, in the browser.
import { locale, plural, rtl, t } from "@/i18n";
import { Engine } from "../engine/client";
import { percent, shareOf } from "../engine/compare";
import { onCopy } from "../engine/ruler";
import { directionOf } from "../scenes/pen";
import { drawPlain, type Fields } from "./draw";
import { family, htmlReport, type Page } from "./html";
import { labelsOf, nameIn } from "./names";
import { prove, release } from "./prove";
import { noteText, pairTitle, setTitle } from "./report";
import { areasText, countText, figuresText, shareText, shortText, sizeText } from "./says";
import { Told } from "./told";
import { stateOf } from "./truth";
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

/** Pictures leave the browser as large as they were compared. */
const layersOf = ({ composed: { a, b, frame }, painted }: Pick<Shown, "composed" | "painted">) => ({ a, b, painted: painted?.canvas ?? null, width: frame.width, height: frame.height });
/** Frames and zones for such a picture. */
const marksOf = ({ result, composed: { ruler } }: Shown, pair: Pair) => ({ areas: result.areas.map((area) => ({ ...area, ...onCopy(area, ruler.scale) })), zones: pair.zones.map(({ box }) => onCopy(box, ruler.scale)) });
const unmarked = { areas: [], zones: [] };

/** The picture in the view that is on screen, in full size. */
export function viewPicture(shown: Shown, view: View, share: number, marks: boolean, fields: Fields, pair: Pair): Promise<Blob> {
  const layers = layersOf(shown);
  const [canvas, c] = sheet(layers.width, layers.height);
  drawPlain(c, { view, share, layers, fields, ignored: t("Ignored"), ...(marks ? marksOf(shown, pair) : unmarked) });
  return blobOf(canvas);
}

/** Digits that the typeface of the large figures has, for every language. */
export const western = (language: string): string => `${language}-u-nu-latn`;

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
  const names = labelsOf(pair);
  const columns = [
    { title: t("Before"), more: names.a, colour: "#007fa8", view: "split", share: 1 },
    { title: t("After"), more: names.b, colour: "#d6006c", view: "split", share: 0 },
    { title: t(viewNames.difference), more: shown.result.changed ? `${shareText(shown.result)}, ${areasText(shown.result)}` : shortText(shown), colour: "#15151a", view: "difference", share: 0 },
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
    drawPlain(c, { view, share, layers, fields, ignored: t("Ignored"), ...(marks && index === 2 ? marksOf(shown, pair) : unmarked) });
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
  let whatChanged = { title: "", figure: "", result: "" };
  const within: string[] = [];
  const same: string[] = [];
  const broken: string[] = [];
  const { background } = work.settings;
  const add = async (pair: (typeof whole)[number]) => {
    const proved = await prove(engine, pair, work.settings, "difference");
    const { composed, painted, result } = proved;
    try {
      const state = stateOf(proved);
      if (state !== "changed" && !only) {
        if (state === "within") within.push(t("{name}: {result}", { name: nameIn(pair.name), result: shortText(proved) }));
        else same.push(pair.name);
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
      const figures = figuresText(proved, background);
      found.push({
        name: only ? t("Before and after") : pair.name,
        share: only ? "" : shareText(result),
        part: shareOf(result) / 100,
        figures: only ? "" : figures,
        note: noteText({ ...proved, pair }),
        width: result.width,
        height: result.height,
        areas: result.areas.map((box) => ({ box, size: sizeText(box), more: `${countText(box.pixels)}, ${t("X {x}, Y {y}", { x: box.x.toLocaleString(language), y: box.y.toLocaleString(language) })}` })),
        zones: pair.zones.map(({ box }) => box),
        before: await shot(composed.a),
        after: await shot(composed.b),
        difference: await shot(painted ?? composed.b),
      });
      if (only) whatChanged = { title: pairTitle(pair.name, proved), figure: percent(result.changed, result.compared, western(language)), result: figures };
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
        heading: only ? only.name : plural(whole.length, "{count} pair of pictures", "{count} pairs of pictures"),
        ...(only ? whatChanged : { title: changed, figure: String(pairs.length), result: changed }),
        font: await typeface(family),
        lead: t("Compared on {date}. Drag the edge on a picture to go from before to after. The numbered frames mark what changed.", { date }),
        pairs,
        lists: [
          { title: t("Within tolerance"), names: within, lines: true },
          { title: t("Identical"), names: same },
          { title: t("Without a partner"), names: work.loose.map(({ path }) => path) },
          { title: t("Not compared"), names: broken },
        ],
        words: { before: t("Before"), after: t("After"), split: t("Split"), difference: t("Difference"), view: t("View"), position: t("Split position"), areas: t("Areas"), settings: t("Settings"), settingsText: settingsText(work.settings), ignored: t("Ignored"), made: t("Made with") },
      }),
    ],
    { type: "text/html" },
  );
}
