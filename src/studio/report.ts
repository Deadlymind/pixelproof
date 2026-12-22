// What a comparison says, as data and as text. No pictures here.
import { type Result, percent, shareOf } from "../engine/compare";
import type { Box } from "../engine/diff";
import type { Composed } from "./compose";
import type { Pair, Settings } from "./work";

const round = (value: number, digits: number): number => Number(value.toFixed(digits));

/** The box around everything that changed. */
export function boundsOf(areas: readonly Box[]): Box | null {
  if (!areas.length) return null;
  const x = Math.min(...areas.map((area) => area.x));
  const y = Math.min(...areas.map((area) => area.y));
  return { x, y, w: Math.max(...areas.map((area) => area.x + area.w)) - x, h: Math.max(...areas.map((area) => area.y + area.h)) - y };
}
const plainBox = ({ x, y, w, h }: Box) => ({ x, y, width: w, height: h });

export type Measured = { pair: Pair; result: Result; composed?: Pick<Composed, "sizes" | "frame" | "scale"> };

export const settingsRecord = ({ tolerance, measure, ignoreSoft, join, background }: Settings) => ({ tolerance, measure, ignoreSoftEdges: ignoreSoft, joinDistance: join, background });

/** One pair in every detail. The names of the fields stay the same from version to version: scripts read them. */
export function record({ pair, result, composed }: Measured, settings: Settings) {
  const side = (slot: "A" | "B") => {
    const key = slot === "A" ? "a" : "b";
    const place = composed?.frame[key][0];
    const size = composed?.sizes[key];
    return {
      slot,
      name: pair[key]?.name ?? null,
      ...(composed && size && place ? { originalWidth: size.width, originalHeight: size.height, width: Math.round(size.width * composed.scale), height: Math.round(size.height * composed.scale), x: place.x, y: place.y } : {}),
    };
  };
  const bounds = boundsOf(result.areas);
  return {
    name: pair.name,
    images: [side("A"), side("B")],
    width: result.width,
    height: result.height,
    alignment: pair.align.anchor === "center" ? "center" : "top-left",
    offset: { x: pair.align.x, y: pair.align.y },
    rowsLinedUp: pair.align.rows,
    ...settingsRecord(settings),
    totalPixels: result.width * result.height,
    comparedPixels: result.compared,
    changedPixels: result.changed,
    changedPercent: round(shareOf(result), 4),
    softEdgePixels: result.soft,
    changedBounds: bounds ? plainBox(bounds) : null,
    changedAreas: result.areas.map((area, index) => ({ number: index + 1, ...plainBox(area), changedPixels: area.pixels })),
    areasNotListed: result.more,
    ignoredZones: pair.zones.map(({ box }, index) => ({ number: index + 1, ...plainBox(box), changedPixels: result.hidden[index] ?? 0 })),
    strongestChange: round(result.peak, 2),
    averageChange: round(result.mean, 4),
    maxChannelDelta: result.channel.max,
    meanMaxChannelDelta: round(result.channel.mean, 4),
    peakAt: result.peakAt,
  };
}

/** A whole set, shorter for each pair. */
export function setRecord(measured: readonly Measured[], others: { broken: readonly string[]; loose: readonly string[] }, settings: Settings) {
  const sorted = byChange(measured);
  return {
    pairs: measured.length,
    changed: sorted.filter(({ result }) => result.changed).length,
    identical: sorted.filter(({ result }) => !result.changed).length,
    ...settingsRecord(settings),
    results: sorted.map((one) => {
      const { name, images, width, height, changedPixels, comparedPixels, changedPercent, changedAreas } = record(one, settings);
      return { name, images: images.map((image) => image.name), width, height, comparedPixels, changedPixels, changedPercent, changedAreas };
    }),
    notCompared: others.broken,
    withoutPartner: others.loose,
  };
}

export const byChange = <T extends { result: Result }>(list: readonly T[]): T[] => [...list].sort((one, two) => shareOf(two.result) - shareOf(one.result) || two.result.changed - one.result.changed);

/** Characters that mean something in a Markdown table. */
const safe = (text: string): string => text.replace(/([\\`*_{}[\]<>|#])/g, "\\$1").replace(/\s+/g, " ");

/** A table for a ticket or a pull request. The words come from outside, in the language of the page. */
export function markdown(measured: readonly Measured[], words: { title: string; columns: readonly [string, string, string]; same: string }, language: string): string {
  const sorted = byChange(measured);
  const changed = sorted.filter(({ result }) => result.changed);
  const number = new Intl.NumberFormat(language);
  const rows = changed.map(({ pair, result }) => `| ${safe(pair.name)} | ${percent(result.changed, result.compared, language)} | ${number.format(result.areas.length + result.more)} |`);
  return [`**${words.title}**`, ...(rows.length ? ["", `| ${words.columns.join(" | ")} |`, "| --- | ---: | ---: |", ...rows] : []), ...(sorted.length > changed.length && sorted.length > 1 ? ["", words.same] : [])].join("\n");
}
