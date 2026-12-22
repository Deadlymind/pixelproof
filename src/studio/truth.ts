// What may be said about a pair. "Identical" is a strong word: it is only used
// when every pixel of both files was compared and not one of them differs. For
// everything that differs without counting there is a reason with a name.
import type { Result } from "../engine/compare";
import { unmoved } from "../engine/frame";
import type { Beyond } from "./beyond";
import type { Laying } from "./compose";

export type Judged = {
  result: Result;
  composed: Laying;
  /** Pixels that differ at full size, when smaller copies show no difference. Null while nobody has counted them. */
  full?: number | null;
  /** What two different files hold and nobody could compare. */
  beyond?: readonly Beyond[];
};

/** Something counts, something differs but does not count, or there is no difference at all. */
export type State = "changed" | "within" | "same";

export type Reason =
  /** Below the tolerance, by up to `peak` percent. */
  | { kind: "faint"; pixels: number; peak: number }
  /** Beyond it, but only where an edge is smoothed. */
  | { kind: "soft"; pixels: number; peak: number }
  /** In zones that do not count. */
  | { kind: "zones"; pixels: number }
  /** Not equally transparent, which the background hides. */
  | { kind: "clear"; pixels: number }
  /** A move took the counterpart of these rows and columns away. */
  | { kind: "moved"; rows: number; columns: number }
  /** Too large to be compared at full size. */
  | { kind: "smaller"; pixels: number | null }
  /** The files differ, and one of them is an animation, or has colours finer than a browser shows. */
  | { kind: Beyond };

/** Nothing at all differs in what was compared. */
export const untouched = ({ changed, soft, faint, covered, clear }: Result): boolean => !(changed || soft || faint || covered || clear);

/** Whether two pictures that had to be made smaller show no difference, which says little about the pictures themselves. */
export const alikeAsCopies = (result: Result, { ruler, align }: Pick<Laying, "ruler" | "align">): boolean => ruler.scale < 1 && !align.x && !align.y && untouched(result);

/** Everything that differs without counting, the most telling first. */
export function reasonsOf({ result, composed, full = null, beyond = [] }: Judged): Reason[] {
  const { faint, faintPeak, soft, softPeak, covered, clear } = result;
  const { align, sizes, ruler } = composed;
  const reasons: Reason[] = [];
  if (faint) reasons.push({ kind: "faint", pixels: faint, peak: faintPeak });
  if (soft) reasons.push({ kind: "soft", pixels: soft, peak: softPeak });
  if (covered) reasons.push({ kind: "zones", pixels: covered });
  if (clear) reasons.push({ kind: "clear", pixels: clear });
  if (!align.rows && (align.x || align.y)) reasons.push({ kind: "moved", rows: Math.min(Math.abs(align.y), sizes.b.height), columns: Math.min(Math.abs(align.x), sizes.b.width) });
  if (untouched(result)) {
    if (ruler.scale < 1 && full !== 0) reasons.push({ kind: "smaller", pixels: full });
    for (const kind of beyond) reasons.push({ kind });
  }
  return reasons;
}

export const stateOf = (judged: Judged): State => (judged.result.changed ? "changed" : reasonsOf(judged).length ? "within" : "same");

/** Two pictures of one size that were compared just as they are, which is all the home page does. */
export function plainly(result: Result): Judged {
  const { width, height } = result;
  const size = { width, height };
  const whole = [{ from: 0, rows: height, x: 0, y: 0 }];
  return { result, composed: { frame: { ...size, a: whole, b: whole, added: [], outside: [] }, ruler: { ...size, scale: 1 }, sizes: { a: size, b: size }, align: unmoved, lined: null } };
}

/** The strongest difference that was left out, in percent. */
export const strongestLeft = ({ result: { faintPeak, softPeak } }: Judged): number => Math.max(faintPeak, softPeak);
