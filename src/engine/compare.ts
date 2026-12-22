// The whole comparison in one call: which pixels changed, and which areas they form.
import { type Area, areasOf } from "./areas";
import { type Diff, diff, type DiffOptions } from "./diff";

export type CompareOptions = DiffOptions & {
  /** Changes this many pixels apart or closer belong to one area. */
  join: number;
};

export type Result = Omit<Diff, "map" | "power"> & {
  width: number;
  height: number;
  areas: Area[];
  /** Small areas beyond the limit of the list. */
  more: number;
  /** How long this took, in milliseconds. */
  ms: number;
};

export type Settings = Pick<CompareOptions, "tolerance" | "measure" | "ignoreSoft" | "join">;
/** 5 of 100 is about 13 steps of grey out of 255: more than a screen adds by itself, less than anyone would call a change. */
export const usual: Settings = { tolerance: 5, measure: "eye", ignoreSoft: true, join: 16 };

export function compare(a: Uint8ClampedArray, b: Uint8ClampedArray, width: number, height: number, options: CompareOptions, veil: Uint8Array | null = null): { result: Result; map: Uint8Array } {
  const start = performance.now();
  const { map, power, ...counts } = diff(a, b, width, height, options, veil);
  const { list, more } = areasOf(map, width, height, options.join, power);
  return { map, result: { ...counts, width, height, areas: list, more, ms: performance.now() - start } };
}

/**
 * JPEG and its like leave faint specks around edges. This is the tolerance that
 * clears all areas which are no stronger than that, or null when there are none.
 */
export function clearing(areas: readonly Area[], tolerance: number, strongest = 25): number | null {
  const specks = areas.filter(({ peak }) => peak <= strongest);
  const needed = Math.ceil(Math.max(0, ...specks.map(({ peak }) => peak)));
  return needed > tolerance ? needed : null;
}

/** The changed share of everything that was compared, from 0 to 100. */
export const shareOf = (result: Pick<Result, "changed" | "compared">): number => (result.compared ? (100 * result.changed) / result.compared : 0);

/**
 * A share as a text with two decimals. A few changed pixels never read as
 * 0.00%, and a few equal ones never as 100.00%.
 */
export function percent(changed: number, compared: number, language = "en"): string {
  const share = compared ? changed / compared : 0;
  const format = new Intl.NumberFormat(language, { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (changed && share < 0.0001) return `<${format.format(0.0001)}`;
  if (changed < compared && share > 0.9999) return `>${format.format(0.9999)}`;
  return format.format(share);
}
