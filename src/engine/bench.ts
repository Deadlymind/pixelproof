// Holds two pictures and answers questions about them. It runs in a worker, or
// on the page itself when workers are not to be had.
import { compare, type CompareOptions, type Result } from "./compare";
import { type Look, paint } from "./paint";
import { lineUp, type Lining, printsOf, worthwhile } from "./rows";
import { findShift, type Shift } from "./shift";

type Pixels = Uint8ClampedArray<ArrayBuffer>;
export type Frames = { width: number; height: number; a: Pixels; b: Pixels };
/** A better way to lay the two pictures on each other. */
export type Hint = { shift: Shift | null; lining: Lining | null };

export type Ask =
  | { kind: "load"; frames: Frames }
  | { kind: "compare"; options: CompareOptions; look: Look | null }
  | { kind: "paint"; look: Look }
  /** Rows of each picture that carry something; below them the frame is only filled up. */
  | { kind: "hint"; rowsA: number; rowsB: number }
  | { kind: "lining"; rowsA: number; rowsB: number };

export type Answers = {
  load: null;
  compare: { result: Result; picture: Pixels | null };
  paint: { picture: Pixels };
  hint: Hint;
  lining: Lining;
};
export type Answer = Answers[keyof Answers];

export class Bench {
  private frames: Frames | null = null;
  private map: Uint8Array | null = null;

  answer(ask: Ask): Answer {
    if (ask.kind === "load") {
      this.frames = ask.frames;
      this.map = null;
      return null;
    }
    const { frames } = this;
    if (!frames) throw new Error("There is nothing to compare yet.");
    const { a, b, width, height } = frames;
    switch (ask.kind) {
      case "compare": {
        const { result, map } = compare(a, b, width, height, ask.options);
        this.map = map;
        return { result, picture: ask.look ? paint(ask.look, a, b, map) : null };
      }
      case "paint":
        return { picture: paint(ask.look, a, b, this.map ?? new Uint8Array(width * height)) };
      case "hint": {
        const shift = findShift(a, b, width, height);
        if (shift) return { shift, lining: null };
        const lining = this.lining(frames, ask.rowsA, ask.rowsB);
        return { shift: null, lining: worthwhile(lining) ? lining : null };
      }
      case "lining":
        return this.lining(frames, ask.rowsA, ask.rowsB);
    }
  }

  private lining({ a, b, width, height }: Frames, rowsA: number, rowsB: number): Lining {
    return lineUp(printsOf(a, width, Math.min(height, rowsA)), printsOf(b, width, Math.min(height, rowsB)));
  }
}

/** Memory that can be handed over instead of being copied. */
export const cargo = (message: Ask | Answer): Transferable[] => {
  if (message && "frames" in message) return [message.frames.a.buffer, message.frames.b.buffer];
  if (message && "picture" in message && message.picture) return [message.picture.buffer];
  return [];
};
