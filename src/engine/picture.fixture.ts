// Small pictures for the tests, painted with rectangles.
export type Colour = readonly [number, number, number];
export const white: Colour = [255, 255, 255];
export const black: Colour = [0, 0, 0];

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
