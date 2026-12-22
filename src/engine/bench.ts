// Holds two pictures and answers questions about them. It runs in a worker, or
// on the page itself when workers are not to be had.
import { compare, type CompareOptions, type Result } from "./compare";
import { distance, type Measure } from "./diff";
import { flatten } from "./flatten";
import { type Look, paint } from "./paint";
import { lineUp, type Lining, printsOf, worthwhile } from "./rows";
import { findShift, type Shift } from "./shift";

type Pixels = Uint8ClampedArray<ArrayBuffer>;
export type Frames = {
  width: number;
  height: number;
  a: Pixels;
  b: Pixels;
  /** How bright the grey is that lies behind transparent pixels, from 0 to 255. Without it all pixels have to be opaque. */
  ground?: number;
};
/** The colours of one spot in both pictures, as red, green and blue. */
export type Probe = { a: [number, number, number]; b: [number, number, number]; distance: number };
/** A better way to lay the two pictures on each other. */
export type Hint = { shift: Shift | null; lining: Lining | null };

export type Ask =
  | { kind: "load"; frames: Frames }
  | { kind: "compare"; options: CompareOptions; look: Look | null }
  | { kind: "paint"; look: Look }
  | { kind: "probe"; x: number; y: number; measure: Measure }
  /** Rows of each picture that carry something; below them the frame is only filled up. */
  | { kind: "hint"; rowsA: number; rowsB: number }
  | { kind: "lining"; rowsA: number; rowsB: number };

export type Answers = {
  load: null;
  compare: { result: Result; picture: Pixels | null };
  paint: { picture: Pixels };
  probe: Probe | null;
  hint: Hint;
  lining: Lining;
};
export type Answer = Answers[keyof Answers];

const prints = ({ a, b, width, height }: Frames, rowsA: number, rowsB: number): [Float64Array, Float64Array] => [printsOf(a, width, Math.min(height, rowsA)), printsOf(b, width, Math.min(height, rowsB))];

/** Whether these rows of a picture are of one single colour. */
function even(data: Uint8ClampedArray, width: number, rows: number): boolean {
  for (let i = 4; i < width * rows * 4; i += 1) if (data[i] !== data[i - 4]) return false;
  return true;
}

/**
 * Rows that were added push everything below them down, which looks much like a
 * move of the whole picture. The explanation under which more rows meet wins.
 * When that is a draw, it depends on what a move would push out of the picture:
 * an empty strip is no loss, but anything on it is a change that has to count.
 */
function better({ a, b, width }: Frames, shift: Shift | null, one: Float64Array, two: Float64Array): Hint {
  const lining = lineUp(one, two);
  if (!worthwhile(lining)) return { shift, lining: null };
  if (!shift || shift.x) return { shift: null, lining };
  const moved = one.reduce((count, print, row) => (print === two[row + shift.y] ? count + 1 : count), 0);
  const gain = lining.after - moved;
  // When one picture is longer there must be rows that the other one lacks.
  const wins = lining.added !== lining.removed ? gain >= 0 : gain >= 8 || (gain >= 0 && !even(shift.y > 0 ? b : a, width, Math.abs(shift.y)));
  return wins ? { shift: null, lining } : { shift, lining: null };
}

export class Bench {
  private frames: Frames | null = null;
  private map: Uint8Array | null = null;
  /** Where the two pictures are not equally transparent. */
  private veil: Uint8Array | null = null;

  answer(ask: Ask): Answer {
    if (ask.kind === "load") {
      this.frames = ask.frames;
      this.veil = flatten(ask.frames);
      this.map = null;
      return null;
    }
    const { frames } = this;
    if (!frames) throw new Error("There is nothing to compare yet.");
    const { a, b, width, height } = frames;
    switch (ask.kind) {
      case "compare": {
        const { result, map } = compare(a, b, width, height, ask.options, this.veil);
        this.map = map;
        return { result, picture: ask.look ? paint(ask.look, a, b, map) : null };
      }
      case "paint":
        return { picture: paint(ask.look, a, b, this.map ?? new Uint8Array(width * height)) };
      case "probe": {
        const { x, y } = ask;
        if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= width || y >= height) return null;
        const at = (y * width + x) * 4;
        const [one, two] = [a, b].map((data): [number, number, number] => [data[at], data[at + 1], data[at + 2]]);
        return { a: one, b: two, distance: distance(one, two, ask.measure) };
      }
      case "hint":
        return better(frames, findShift(a, b, width, height), ...prints(frames, ask.rowsA, ask.rowsB));
      case "lining":
        return lineUp(...prints(frames, ask.rowsA, ask.rowsB));
    }
  }
}

/** Memory that can be handed over instead of being copied. */
export const cargo = (message: Ask | Answer): Transferable[] => {
  if (message && "frames" in message) return [message.frames.a.buffer, message.frames.b.buffer];
  if (message && "picture" in message && message.picture) return [message.picture.buffer];
  return [];
};
