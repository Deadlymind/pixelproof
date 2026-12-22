// The whole way from two files to a result.
import type { Engine } from "../engine/client";
import type { Result } from "../engine/compare";
import { unmoved } from "../engine/frame";
import type { Look } from "../engine/paint";
import type { Band } from "../engine/rows";
import { t } from "@/i18n";
import { type Composed, compose } from "./compose";
import { open, type Opened } from "./pictures";
import { Told } from "./told";
import { canvasOf } from "./views";
import type { Pair, Picture, Settings, Zone } from "./work";

export type Laid = {
  composed: Composed;
  bands?: readonly Band[];
  /** Which of the pairs that the engine was given this is. */
  turn: number;
};
export type Proved = Laid & { result: Result; painted: HTMLCanvasElement | null };
type Whole = Pair & { a: Picture; b: Picture };

/** How the rows of both pictures line up. Null when nobody wants to know any more. */
export async function linesOf(engine: Engine, a: Opened, b: Opened, background: string, wanted: () => boolean = () => true): Promise<readonly Band[] | null> {
  // Rows are counted from the top of each picture, whatever else moves them.
  const { composed, frames } = await compose(a, b, unmoved, background);
  release(composed);
  if (!wanted()) return null;
  await engine.load(frames);
  if (!wanted()) return null;
  return (await engine.lining(composed.rows.a, composed.rows.b)).bands;
}

/**
 * Puts the pair on its frames and hands them to the engine. Rows are lined up
 * first when that is asked for. Null when nobody wants the answer any more: the
 * engine then keeps what a newer call has given it.
 */
export async function layOut(engine: Engine, a: Opened, b: Opened, align: Pair["align"], background: string, wanted: () => boolean = () => true): Promise<Laid | null> {
  const bands = align.rows ? ((await linesOf(engine, a, b, background, wanted)) ?? undefined) : undefined;
  if (!wanted()) return null;
  const { composed, frames } = await compose(a, b, align, background, bands);
  if (!wanted()) {
    release(composed);
    return null;
  }
  const loaded = engine.load(frames);
  const { turn } = engine;
  try {
    await loaded;
  } catch (error) {
    release(composed);
    throw error;
  }
  return { composed, bands, turn };
}

export function release({ a, b }: Composed): void {
  a.close();
  b.close();
}

export const optionsOf = ({ tolerance, measure, ignoreSoft, join }: Settings, zones: readonly Zone[], { frame }: Composed) => ({ tolerance, measure, ignoreSoft, join, zones: zones.map(({ box }) => box), outside: frame.outside, added: frame.added });

/** Opens and compares one pair of a set, start to finish. */
export async function prove(engine: Engine, pair: Whole, settings: Settings, look: Look | null): Promise<Proved> {
  const opened: Opened[] = [];
  let laid: Laid | null = null;
  try {
    for (const picture of [pair.a, pair.b]) opened.push(await open(picture));
    laid = await layOut(engine, opened[0], opened[1], pair.align, settings.background);
    const answer = laid && (await engine.compare(optionsOf(settings, pair.zones, laid.composed), look));
    if (!laid || !answer) throw new Error("The comparison was replaced by another one.");
    if (!answer.result.compared) throw new Told(t("Zones cover the whole picture, or the later one was moved out of sight."));
    return { ...laid, result: answer.result, painted: answer.picture ? canvasOf(answer.picture, answer.result.width, answer.result.height) : null };
  } catch (error) {
    if (laid) release(laid.composed);
    throw error;
  } finally {
    for (const picture of opened) picture.close();
  }
}
