// Pairs for the tests: two drawn pictures, laid on their frame and compared
// step by step like the workspace does it, only without a canvas.
import { compare } from "../engine/compare";
import { flatten } from "../engine/flatten";
import { laid, type Sheet } from "../engine/picture.fixture";
import { resultOnFile } from "../engine/ruler";
import { lineUp, printsOf } from "../engine/rows";
import { optionsOf } from "./options";
import type { Measured } from "./report";
import { defaults, newPair, type Pair, type Settings } from "./work";

type Change = {
  settings?: Partial<Settings>;
  pair?: Partial<Pair>;
  /** Takes the drawings for smaller copies of pictures that are this many times as large. */
  times?: number;
};

export function judge(name: string, a: Sheet, b: Sheet, { settings, pair: more, times = 1 }: Change = {}): Measured {
  const used = { ...defaults, ...settings };
  const pair: Pair = { ...newPair(name, { id: `${name}-a`, name: `${name}.old.png` }, { id: `${name}-b`, name: `${name}.new.png` }), ...more };
  const { align, zones } = pair;
  const lining = align.rows ? lineUp(printsOf(a.data, a.width, a.height), printsOf(b.data, b.width, b.height)) : null;
  const { frame, frames } = laid(a, b, { ...align, x: align.x / times, y: align.y / times }, used.background === "black" ? 0 : 255, lining?.bands);
  const large = ({ width, height }: Sheet) => ({ width: width * times, height: height * times });
  const composed = {
    frame,
    ruler: { width: frame.width * times, height: frame.height * times, scale: 1 / times },
    sizes: { a: large(a), b: large(b) },
    align,
    lined: lining && { added: lining.added * times, removed: lining.removed * times },
  };
  const { result } = compare(frames.a, frames.b, frame.width, frame.height, optionsOf(used, zones, composed), flatten(frames));
  return { pair, result: resultOnFile(result, composed.ruler), composed };
}
