// Figures made of squares, five across and seven down, like the large ones in
// the editor. A report is a single file, so it cannot bring their typeface along.
const shapes: Record<string, { wide: number; rows: readonly number[] }> = {
  "0": { wide: 5, rows: [14, 17, 17, 17, 17, 17, 14] },
  "1": { wide: 5, rows: [4, 12, 4, 4, 4, 4, 14] },
  "2": { wide: 5, rows: [14, 17, 1, 2, 4, 8, 31] },
  "3": { wide: 5, rows: [31, 2, 4, 2, 1, 17, 14] },
  "4": { wide: 5, rows: [2, 6, 10, 18, 31, 2, 2] },
  "5": { wide: 5, rows: [31, 16, 30, 1, 1, 17, 14] },
  "6": { wide: 5, rows: [6, 8, 16, 30, 17, 17, 14] },
  "7": { wide: 5, rows: [31, 1, 2, 4, 8, 8, 8] },
  "8": { wide: 5, rows: [14, 17, 17, 14, 17, 17, 14] },
  "9": { wide: 5, rows: [14, 17, 17, 15, 1, 2, 12] },
  // Wider than the others: with less room its two rings are only dots, and it reads as a cross.
  "%": { wide: 7, rows: [113, 82, 116, 8, 23, 37, 71] },
  "<": { wide: 3, rows: [0, 1, 2, 4, 2, 1, 0] },
  ">": { wide: 3, rows: [0, 4, 2, 1, 2, 4, 0] },
  ".": { wide: 2, rows: [0, 0, 0, 0, 0, 3, 3] },
  ",": { wide: 2, rows: [0, 0, 0, 0, 3, 3, 2] },
};
const side = 0.92;

/** A text of figures as one SVG path, with how wide it is. What has no shape leaves a small gap. */
export function squares(text: string): { path: string; width: number } {
  let path = "";
  let at = 0;
  for (const letter of text) {
    const shape = shapes[letter];
    if (shape) {
      shape.rows.forEach((row, y) => {
        for (let x = 0; x < shape.wide; x += 1) if ((row >> (shape.wide - 1 - x)) & 1) path += `M${at + x} ${y}h${side}v${side}h-${side}z`;
      });
    }
    at += (shape?.wide ?? 1) + 1;
  }
  return { path, width: Math.max(1, at - 1) };
}
