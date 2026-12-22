// A few strokes that the invented screens are drawn with. Shapes are written as
// SVG path data and placed with `at`.

/** Where a text is read from. Figures and names in Latin letters stay as they are, also on an Arabic page. */
export const directionOf = (text: string): "ltr" | "rtl" => (/[\u0590-\u08ff\ufb1d-\ufefc]/.test(text) ? "rtl" : "ltr");

export type Words = { size?: number; weight?: number; colour?: string; align?: "left" | "right" | "center"; room?: number };
type Place = { turn?: number; flip?: boolean; scale?: number };

export class Pen {
  constructor(
    readonly c: CanvasRenderingContext2D,
    private readonly family: string,
  ) {
    c.lineCap = "round";
    c.lineJoin = "round";
  }

  protected shape(path: string): Path2D {
    return new Path2D(path);
  }

  box(x: number, y: number, w: number, h: number, colour: string, radius: number | number[] = 0): void {
    this.c.fillStyle = colour;
    this.c.beginPath();
    this.c.roundRect(x, y, w, h, radius);
    this.c.fill();
  }

  disc(x: number, y: number, radius: number, colour: string): void {
    this.c.fillStyle = colour;
    this.c.beginPath();
    this.c.arc(x, y, radius, 0, Math.PI * 2);
    this.c.fill();
  }

  arc(x: number, y: number, radius: number, from: number, to: number, colour: string, width: number): void {
    this.c.strokeStyle = colour;
    this.c.lineWidth = width;
    this.c.lineCap = "butt";
    this.c.beginPath();
    this.c.arc(x, y, radius, from, to);
    this.c.stroke();
    this.c.lineCap = "round";
  }

  fill(path: string, colour: string): void {
    this.c.fillStyle = colour;
    this.c.fill(this.shape(path));
  }

  line(path: string, colour: string, width = 1, dash: number[] = []): void {
    this.c.strokeStyle = colour;
    this.c.lineWidth = width;
    this.c.setLineDash(dash);
    this.c.stroke(this.shape(path));
    this.c.setLineDash([]);
  }

  /** Draws around a new origin, turned (in degrees), flipped or scaled. */
  at(x: number, y: number, draw: () => void, { turn = 0, flip = false, scale = 1 }: Place = {}): void {
    this.c.save();
    this.c.translate(x, y);
    this.c.rotate((turn * Math.PI) / 180);
    this.c.scale(flip ? -scale : scale, scale);
    draw();
    this.c.restore();
  }

  /** Draws only inside a box with round corners. */
  within(x: number, y: number, w: number, h: number, radius: number, draw: () => void): void {
    this.c.save();
    this.c.beginPath();
    this.c.roundRect(x, y, w, h, radius);
    this.c.clip();
    draw();
    this.c.restore();
  }

  /** Writes one line and returns its width. Longer languages get smaller letters, and an ellipsis at the very end. */
  words(text: string, x: number, y: number, { size = 12, weight = 450, colour = "#17303A", align = "left", room = 640 }: Words = {}): number {
    const { c } = this;
    const measure = (shown: string, points: number) => {
      c.font = `${weight} ${points}px ${this.family}`;
      return c.measureText(shown).width;
    };
    c.fillStyle = colour;
    c.direction = directionOf(text);
    c.textAlign = align;
    c.textBaseline = "alphabetic";
    let shown = text;
    let points = size;
    let wide = measure(shown, points);
    if (wide > room) {
      points = Math.max(size * 0.78, (size * room) / wide);
      wide = measure(shown, points);
    }
    const letters = [...text];
    while (wide > room && letters.length > 1) {
      letters.pop();
      shown = `${letters.join("").trimEnd()}…`;
      wide = measure(shown, points);
    }
    c.fillText(shown, x, y);
    return wide;
  }
}
