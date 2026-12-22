// The truth about a pair in words, the same ones in the editor, in a set, in
// the report and in Markdown.
import { locale, plural, t } from "@/i18n";
import { percent, type Result } from "../engine/compare";
import type { Box } from "../engine/diff";
import type { Laying } from "./compose";
import { type Judged, type Reason, reasonsOf, strongestLeft } from "./truth";
import type { Pair, Settings } from "./work";

const number = (value: number): string => value.toLocaleString(locale());
/** A few things in a row, the way the language does it. */
const row = (parts: readonly string[]): string => new Intl.ListFormat(locale(), { style: "short", type: "unit" }).format(parts);
const joined = (parts: readonly string[]): string => parts.filter(Boolean).join(" ");

/** How far apart two colours are, in percent. Something is never rounded down to nothing. */
export const peakText = (peak: number): string => number(peak ? Math.max(0.1, Math.round(peak * 10) / 10) : 0);
export const sizeText = ({ w, h }: Pick<Box, "w" | "h">): string => t("{width} × {height} px", { width: number(w), height: number(h) });
export const countText = (pixels: number): string => plural(pixels, "{total} changed pixel", "{total} changed pixels", { total: number(pixels) });
/** The same in few words, for a line under the number of areas. */
export const inShort = (pixels: number): string => plural(pixels, "{total} pixel", "{total} pixels", { total: number(pixels) });
export const areasText = (result: Result): string => plural(result.areas.length + result.more, "{count} changed area", "{count} changed areas");
export const pixelsText = (result: Result): string => t("{changed} of {all} pixels changed.", { changed: number(result.changed), all: number(result.compared) });
export const shareText = (result: Result): string => percent(result.changed, result.compared, locale());
/** How long the engine took. */
export const timeText = (ms: number): string => {
  const whole = Math.max(1, Math.round(ms));
  return plural(whole, "Compared in {total} millisecond.", "Compared in {total} milliseconds.", { total: number(whole) });
};
export const smallerText = (scale: number): string => t("Both pictures were made smaller, to {scale} of their size, because they are too large for a browser.", { scale: scale.toLocaleString(locale(), { style: "percent" }) });

/** "2 rows, 3 columns" */
const linesText = ({ rows, columns }: { rows: number; columns: number }): string =>
  row([...(rows ? [plural(rows, "{total} row", "{total} rows", { total: number(rows) })] : []), ...(columns ? [plural(columns, "{total} column", "{total} columns", { total: number(columns) })] : [])]);

/** What became of a pair, in a few words. "Identical" stands alone: everything else that did not change has another name. */
export function shortText(judged: Judged): string {
  if (judged.result.changed) return shareText(judged.result);
  const [reason, next] = reasonsOf(judged);
  const peak = peakText(strongestLeft(judged));
  switch (reason?.kind) {
    case "faint":
      return next?.kind === "soft" ? t("Faint or on soft edges, up to {peak}%", { peak }) : t("Within tolerance, up to {peak}%", { peak });
    case "soft":
      return t("Only on soft edges, up to {peak}%", { peak });
    case "zones":
      return t("Only in ignored zones");
    case "clear":
      return t("Only the transparency differs");
    case "moved":
      return t("Moved, not compared: {parts}", { parts: linesText(reason) });
    case "smaller":
      return reason.pixels === null ? t("No difference at {scale} of their size", { scale: judged.composed.ruler.scale.toLocaleString(locale(), { style: "percent" }) }) : t("Only at full size");
    case "frames":
      return t("Only the first frames compared");
    case "depth":
      return t("Only compared in 8 bits");
    default:
      return t("Identical");
  }
}

/** One thing that differs without counting, as a sentence. */
export function reasonText(reason: Reason, { ruler }: Pick<Laying, "ruler">, background: Settings["background"]): string {
  switch (reason.kind) {
    case "faint":
      return plural(reason.pixels, "{total} pixel differs by {peak}%, which the tolerance allows.", "{total} pixels differ by up to {peak}%, which the tolerance allows.", { total: number(reason.pixels), peak: peakText(reason.peak) });
    case "soft":
      return plural(reason.pixels, "{total} pixel differs, but it only smooths an edge.", "{total} pixels differ, but they only smooth an edge.", { total: number(reason.pixels) });
    case "zones":
      return plural(reason.pixels, "{total} pixel differs in an ignored zone.", "{total} pixels differ in ignored zones.", { total: number(reason.pixels) });
    case "clear":
      return joined([
        plural(reason.pixels, "{total} pixel is not as transparent as before.", "{total} pixels are not as transparent as before.", { total: number(reason.pixels) }),
        background === "white" ? t("On white that cannot be seen.") : t("On black that cannot be seen."),
      ]);
    case "moved":
      return t("Without a counterpart after the move, and not compared: {parts}.", { parts: linesText(reason) });
    case "frames":
      return t("The two files differ. Of an animation only the first picture is compared, and there is no difference in that one.");
    case "depth":
      return t("The two files differ, and they hold finer colours than a browser shows. There is no difference in the 8 bits that it compares.");
    case "smaller": {
      const part = ruler.scale.toLocaleString(locale(), { style: "percent" });
      return reason.pixels === null
        ? t("The pictures are too large for a browser. At {scale} of their size it finds no difference.", { scale: part })
        : plural(reason.pixels, "{total} pixel differs at full size, but it is lost at {scale}, the size they were compared at.", "{total} pixels differ at full size, but they are lost at {scale}, the size they were compared at.", { total: number(reason.pixels), scale: part });
    }
  }
}

/** What was left out of a count, right beside it. Empty when nothing was. */
export function leftOutText({ result: { soft, faint, covered, clear } }: Pick<Judged, "result">): string {
  const parts = [
    soft ? t("{total} on soft edges", { total: number(soft) }) : "",
    faint ? t("{total} within the tolerance", { total: number(faint) }) : "",
    covered ? t("{total} in ignored zones", { total: number(covered) }) : "",
    clear ? t("{total} only in their transparency", { total: number(clear) }) : "",
  ].filter(Boolean);
  return parts.length ? t("Left out: {list}.", { list: row(parts) }) : "";
}

/** Which picture has more rows or columns. What only one of them has counts as changed. */
export function sizesText({ sizes: { a, b }, align }: Pick<Laying, "sizes" | "align">): string {
  const rows = align.rows ? 0 : b.height - a.height;
  const columns = b.width - a.width;
  const [tall, wide] = [Math.abs(rows), Math.abs(columns)].map((count) => ({ total: number(count) }));
  return joined([
    rows > 0 ? plural(rows, "The later picture has {total} more row.", "The later picture has {total} more rows.", tall) : rows ? plural(-rows, "The later picture has {total} row fewer.", "The later picture has {total} rows fewer.", tall) : "",
    columns > 0 ? plural(columns, "The later picture has {total} more column.", "The later picture has {total} more columns.", wide) : columns ? plural(-columns, "The later picture has {total} column fewer.", "The later picture has {total} columns fewer.", wide) : "",
  ]);
}

/** The whole result in a few sentences: what counted, what did not, and why. */
export function resultText(judged: Judged, background: Settings["background"]): string {
  const { result, composed } = judged;
  const reasons = reasonsOf(judged);
  if (!result.changed) return reasons.length ? joined(reasons.map((reason) => reasonText(reason, composed, background))) : t("Both pictures are the same in every pixel.");
  const moved = reasons.filter(({ kind }) => kind === "moved").map((reason) => reasonText(reason, composed, background));
  return joined([pixelsText(result), leftOutText(judged), ...moved, sizesText(composed)]);
}

/** The same with the number of areas before it, for places where nothing else says it. */
export const figuresText = (judged: Judged, background: Settings["background"]): string => joined([judged.result.changed ? `${areasText(judged.result)}.` : "", resultText(judged, background)]);

/** How two pictures were laid on each other, and what was left out on purpose. Empty when they were compared just as they are. */
export function layingText({ zones }: Pick<Pair, "zones">, { result, composed }: Judged): string {
  const { frame, align, lined, sizes, ruler } = composed;
  const { a, b } = sizes;
  const moves = [
    align.y ? t(align.y < 0 ? "{count} px up" : "{count} px down", { count: number(Math.abs(align.y)) }) : "",
    align.x ? t(align.x < 0 ? "{count} px to the left" : "{count} px to the right", { count: number(Math.abs(align.x)) }) : "",
  ].filter(Boolean);
  const apart = frame.outside.reduce((sum, { w, h }) => sum + w * h, 0);
  const zoned = Math.round((frame.width * frame.height - apart - result.compared) / ruler.scale ** 2);
  return joined([
    a.width === b.width && a.height === b.height ? "" : t("The earlier picture is {before}, the later one {after}.", { before: sizeText({ w: a.width, h: a.height }), after: sizeText({ w: b.width, h: b.height }) }),
    moves.length ? t("The later picture was moved: {moves}.", { moves: row(moves) }) : "",
    lined ? t("The rows were lined up: {added} added, {removed} removed.", { added: number(lined.added), removed: number(lined.removed) }) : "",
    zones.length ? plural(zones.length, "{count} ignored zone, {total} pixels.", "{count} ignored zones, {total} pixels.", { total: number(zoned) }) : "",
    ruler.scale < 1 ? smallerText(ruler.scale) : "",
  ]);
}
