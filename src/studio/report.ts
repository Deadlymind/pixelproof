// What a comparison says, as data and as a table. No pictures here.
import { plural, t } from "@/i18n";
import { shareOf } from "../engine/compare";
import type { Box } from "../engine/diff";
import { labelsOf, nameIn } from "./names";
import { figuresText, layingText, leftOutText, shareText, shortText } from "./says";
import { type Judged, reasonsOf, stateOf } from "./truth";
import type { Pair, Picture, Settings } from "./work";

const round = (value: number, digits: number): number => Number(value.toFixed(digits));

/** The box around everything that changed. */
export function boundsOf(areas: readonly Box[]): Box | null {
  if (!areas.length) return null;
  const x = Math.min(...areas.map((area) => area.x));
  const y = Math.min(...areas.map((area) => area.y));
  return { x, y, w: Math.max(...areas.map((area) => area.x + area.w)) - x, h: Math.max(...areas.map((area) => area.y + area.h)) - y };
}
const plainBox = ({ x, y, w, h }: Box) => ({ x, y, width: w, height: h });

export type Measured = Judged & { pair: Pair };

const settingsRecord = ({ tolerance, measure, ignoreSoft, join, background }: Settings) => ({ tolerance, measure, ignoreSoftEdges: ignoreSoft, joinDistance: join, background });
const states = { changed: "changed", within: "within-tolerance", same: "identical" } as const;
const kinds = { faint: "within-tolerance", soft: "soft-edges", zones: "ignored-zones", clear: "transparency", moved: "moved-out", smaller: "smaller-copies", frames: "other-frames", depth: "finer-colours" } as const;
/** A file by name, and with its folders where it came with any. */
const fileRecord = (picture: Picture | null) => ({ name: picture?.name ?? null, ...(picture?.path ? { path: picture.path } : {}) });

/** What became of a pair, and how its pictures were laid on each other. All places are in pixels of the files. */
function outcomeRecord(measured: Measured) {
  const { pair, result, composed, full = null } = measured;
  const { frame, ruler, align, lined } = composed;
  const reasons = reasonsOf(measured);
  const moved = reasons.find((reason) => reason.kind === "moved");
  return {
    state: states[stateOf(measured)],
    // Everything that differs and was left out of the count. Only an identical pair, or one where all of it counts, has nothing here.
    notCounted: reasons.map(({ kind }) => kinds[kind]),
    width: result.width,
    height: result.height,
    // Less than 1 when the pictures were too large. The pixels were counted on copies of this size.
    scale: round(ruler.scale, 4),
    alignment: align.anchor === "center" ? "center" : "top-left",
    offset: { x: align.x, y: align.y },
    rowsLinedUp: align.rows,
    rowsAdded: lined?.added ?? 0,
    rowsRemoved: lined?.removed ?? 0,
    rowsWithoutCounterpart: moved?.rows ?? 0,
    columnsWithoutCounterpart: moved?.columns ?? 0,
    totalPixels: frame.width * frame.height,
    comparedPixels: result.compared,
    changedPixels: result.changed,
    changedPercent: round(shareOf(result), 4),
    // Of everything that counts, or, when nothing does, of what was left out.
    strongestDifference: round(result.peak, 2),
    peakAt: result.peakAt,
    softEdgePixels: result.soft,
    strongestSoftEdge: round(result.softPeak, 2),
    withinTolerancePixels: result.faint,
    strongestWithinTolerance: round(result.faintPeak, 2),
    transparencyOnlyPixels: result.clear,
    inIgnoredZonesPixels: result.covered,
    // Counted only when smaller copies of large pictures look alike.
    ...(full === null ? {} : { differentAtFullSizePixels: full }),
    changedAreas: result.areas.map((area, index) => ({ number: index + 1, ...plainBox(area), changedPixels: area.pixels, strongestDifference: area.peak })),
    areasNotListed: result.more,
    ignoredZones: pair.zones.map(({ box }, index) => ({ number: index + 1, ...plainBox(box), differentPixels: result.hidden[index] ?? 0 })),
  };
}

/** One pair in every detail. The names of the fields stay the same from version to version: scripts read them. */
export function record(measured: Measured, settings: Settings) {
  const { pair, result, composed } = measured;
  const { scale } = composed.ruler;
  const side = (slot: "A" | "B") => {
    const key = slot === "A" ? "a" : "b";
    const [place] = composed.frame[key];
    const { width, height } = composed.sizes[key];
    return { slot, ...fileRecord(pair[key]), originalWidth: width, originalHeight: height, width, height, x: Math.round((place?.x ?? 0) / scale), y: Math.round((place?.y ?? 0) / scale) };
  };
  const bounds = boundsOf(result.areas);
  return {
    name: pair.name,
    images: [side("A"), side("B")],
    ...settingsRecord(settings),
    ...outcomeRecord(measured),
    changedBounds: bounds ? plainBox(bounds) : null,
    averageChange: round(result.mean, 4),
    maxChannelDelta: result.channel.max,
    meanMaxChannelDelta: round(result.channel.mean, 4),
  };
}

/** A whole set. */
export function setRecord(measured: readonly Measured[], others: { broken: readonly string[]; loose: readonly string[] }, settings: Settings) {
  const sorted = byChange(measured);
  const count = (state: ReturnType<typeof stateOf>) => sorted.filter((one) => stateOf(one) === state).length;
  return {
    pairs: measured.length,
    changed: count("changed"),
    withinTolerance: count("within"),
    identical: count("same"),
    ...settingsRecord(settings),
    results: sorted.map((one) => {
      const { a, b } = one.composed.sizes;
      return { name: one.pair.name, images: [{ ...fileRecord(one.pair.a), ...a }, { ...fileRecord(one.pair.b), ...b }], ...outcomeRecord(one) };
    }),
    notCompared: others.broken,
    withoutPartner: others.loose,
  };
}

/** What changed most comes first, and what is identical last. */
export const byChange = <T extends Judged>(list: readonly T[]): T[] => {
  const rank = { changed: 2, within: 1, same: 0 };
  return [...list].sort((one, two) => rank[stateOf(two)] - rank[stateOf(one)] || shareOf(two.result) - shareOf(one.result) || two.result.changed - one.result.changed || two.result.peak - one.result.peak);
};

/** Without characters that mean something in a Markdown table, and without those that nobody sees. */
const safe = (text: string): string => text.replace(/[\u2068\u2069]/g, "").replace(/([\\`*_{}[\]<>|#])/g, "\\$1").replace(/\s+/g, " ");

export const setTitle = (changed: number, all: number): string => plural(all, "{changed} of {count} picture changed", "{changed} of {count} pictures changed", { changed });
/** The result of one pair behind its name. */
export const pairTitle = (name: string, judged: Judged): string => (judged.result.changed ? t("{name}: {share} changed", { name: nameIn(name), share: shareText(judged.result) }) : t("{name}: {result}", { name: nameIn(name), result: shortText(judged) }));

/** Which two files these are, how they were laid on each other, and what was left out on purpose. */
export function noteText(measured: Measured): string {
  const { a, b } = labelsOf(measured.pair);
  return `${t("{before} compared with {after}.", { before: nameIn(a), after: nameIn(b) })} ${layingText(measured.pair, measured)}`.trim();
}

/** A table for a ticket or a pull request. Only pictures without any difference are left out of it, and counted below. */
export function markdown(measured: readonly Measured[], settings: Settings): string {
  const sorted = byChange(measured);
  const table = (list: readonly Measured[]) =>
    list.length ? [`| ${[t("Picture"), t("Changed"), t("Areas")].join(" | ")} |`, "| --- | ---: | ---: |", ...list.map((one) => `| ${safe(one.pair.name)} | ${shortText(one)} | ${one.result.areas.length + one.result.more} |`)].join("\n") : "";
  const join = (parts: readonly string[]) => parts.filter(Boolean).join("\n\n");
  if (sorted.length === 1) {
    const [only] = sorted;
    return join([`**${safe(pairTitle(only.pair.name, only))}**`, `${figuresText(only, settings.background)} ${safe(noteText(only))}`]);
  }
  const differ = sorted.filter((one) => stateOf(one) !== "same");
  const same = sorted.length - differ.length;
  return join([
    `**${setTitle(sorted.filter(({ result }) => result.changed).length, sorted.length)}**`,
    table(differ),
    same ? plural(same, "{count} picture is identical.", "{count} pictures are identical.") : "",
    differ.some(leftOutText) ? t("Soft edges and colours within the tolerance of {value}% do not count.", { value: settings.tolerance }) : "",
  ]);
}
