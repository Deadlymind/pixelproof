// Small pictures for the tests, painted with rectangles and with smooth shapes.
import type { Frames } from "./bench";
import { type Align, type Frame, frameOf, type Slice, unmoved } from "./frame";
import type { Band } from "./rows";

export type Colour = readonly [number, number, number];
export const white: Colour = [255, 255, 255];
export const black: Colour = [0, 0, 0];

/** Both pictures on their common frame, transparent wherever they do not reach, the way the workspace hands them to the engine. */
export function laid(a: Sheet, b: Sheet, align: Align = unmoved, ground = 255, bands?: readonly Band[]): { frame: Frame; frames: Frames } {
  const frame = frameOf(a, b, align, bands);
  const put = (sheet: Sheet, slices: readonly Slice[]) => {
    const data = new Uint8ClampedArray(frame.width * frame.height * 4);
    for (const { from, rows, x, y } of slices) {
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < sheet.width; column += 1) {
          const [left, top] = [x + column, y + row];
          const i = ((from + row) * sheet.width + column) * 4;
          if (left >= 0 && top >= 0 && left < frame.width && top < frame.height) data.set(sheet.data.subarray(i, i + 4), (top * frame.width + left) * 4);
        }
      }
    }
    return data;
  };
  return { frame, frames: { width: frame.width, height: frame.height, a: put(a, frame.a), b: put(b, frame.b), ground } };
}

export class Sheet {
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  constructor(
    readonly width: number,
    readonly height: number,
    colour: Colour = white,
  ) {
    this.data = new Uint8ClampedArray(width * height * 4);
    this.box(0, 0, width, height, colour);
  }
  box(x: number, y: number, w: number, h: number, colour: Colour = black): this {
    for (let row = Math.max(0, y); row < Math.min(this.height, y + h); row += 1) {
      for (let column = Math.max(0, x); column < Math.min(this.width, x + w); column += 1) this.data.set([...colour, 255], (row * this.width + column) * 4);
    }
    return this;
  }
  /** Takes everything away, so that whatever lies behind shows. */
  hole(x: number, y: number, w: number, h: number): this {
    for (let row = y; row < y + h; row += 1) this.data.fill(0, (row * this.width + x) * 4, (row * this.width + x + w) * 4);
    return this;
  }
  /** A shape with smooth edges: each pixel takes as much of the colour as the shape covers of it. */
  smooth(inside: (x: number, y: number) => boolean, colour: Colour = black): this {
    const fine = 8;
    for (let at = 0; at < this.width * this.height; at += 1) {
      const [x, y] = [at % this.width, Math.floor(at / this.width)];
      let part = 0;
      for (let step = 0; step < fine * fine; step += 1) if (inside(x + ((step % fine) + 0.5) / fine, y + (Math.floor(step / fine) + 0.5) / fine)) part += 1 / fine ** 2;
      if (part) colour.forEach((value, channel) => { this.data[at * 4 + channel] += Math.round((value - this.data[at * 4 + channel]) * part); });
    }
    return this;
  }
  disc(x: number, y: number, radius: number, colour?: Colour): this {
    return this.smooth((u, v) => Math.hypot(u - x, v - y) <= radius, colour);
  }
  ring(x: number, y: number, radius: number, wide = 1, colour?: Colour): this {
    return this.smooth((u, v) => Math.abs(Math.hypot(u - x, v - y) - radius) <= wide / 2, colour);
  }
  line(x1: number, y1: number, x2: number, y2: number, wide = 1, colour?: Colour): this {
    const long = Math.hypot(x2 - x1, y2 - y1);
    const [across, down] = [(x2 - x1) / long, (y2 - y1) / long];
    return this.smooth((u, v) => {
      const along = (u - x1) * across + (v - y1) * down;
      return along >= 0 && along <= long && Math.abs((u - x1) * down - (v - y1) * across) <= wide / 2;
    }, colour);
  }
  /** A page full of made-up words: short dark dashes in lines, never two rows of words alike. */
  text(x: number, y: number, w: number, lines: number, seed = 7, colour: Colour = [40, 44, 52]): this {
    let state = seed;
    const next = () => {
      state = (state * 1103515245 + 12345) % 2147483648;
      return state / 2147483648;
    };
    for (let line = 0; line < lines; line += 1) {
      for (let at = x; at < x + w - 14; ) {
        const long = 4 + Math.floor(next() * 12);
        this.box(at, y + line * 12, long, 5, colour);
        this.box(at + Math.floor(next() * long), y + line * 12 - 2, 1, 9, colour);
        at += long + 3 + Math.floor(next() * 4);
      }
    }
    return this;
  }
  /** The same picture, moved. What comes in from the side is white. */
  moved(x: number, y: number): Sheet {
    const copy = new Sheet(this.width, this.height);
    for (let row = 0; row < this.height; row += 1) {
      for (let column = 0; column < this.width; column += 1) {
        const from = ((row - y) * this.width + column - x) * 4;
        if (row - y >= 0 && row - y < this.height && column - x >= 0 && column - x < this.width) copy.data.set(this.data.subarray(from, from + 4), (row * this.width + column) * 4);
      }
    }
    return copy;
  }
}
