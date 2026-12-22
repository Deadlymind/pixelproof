// Pictures that are too large for a browser are compared as smaller copies.
// What people read, type and export are the pixels of their files.
import type { Result } from "./compare";
import type { Box, Point } from "./diff";
import type { Size } from "./frame";
import type { Band } from "./rows";

export type Ruler = Size & {
  /** How large the copies are, 1 or less. The size is the one of the frame at full size. */
  scale: number;
};

/** The pixels of the files under a box on the copies: all that it touches. */
export function onFile({ x, y, w, h }: Box, { scale, width, height }: Ruler): Box {
  if (scale === 1) return { x, y, w, h };
  const [left, top] = [Math.min(width - 1, Math.floor(x / scale)), Math.min(height - 1, Math.floor(y / scale))];
  return { x: left, y: top, w: Math.min(width, Math.ceil((x + w) / scale)) - left, h: Math.min(height, Math.ceil((y + h) / scale)) - top };
}

/** The other way round. Not on whole pixels: the comparison rounds it. */
export const onCopy = ({ x, y, w, h }: Box, scale: number): Box => ({ x: x * scale, y: y * scale, w: w * scale, h: h * scale });

/** The pixel of the files in the middle of a pixel of the copies. */
export const spotOnFile = ({ x, y }: Point, { scale, width, height }: Ruler): Point => ({ x: Math.min(width - 1, Math.floor((x + 0.5) / scale)), y: Math.min(height - 1, Math.floor((y + 0.5) / scale)) });
export const spotOnCopy = ({ x, y }: Point, scale: number): Point => ({ x: Math.floor((x + 0.5) * scale), y: Math.floor((y + 0.5) * scale) });

/** A result with all of its places and sizes in pixels of the files. The numbers of pixels stay those that were counted. */
export function resultOnFile(result: Result, ruler: Ruler): Result {
  if (ruler.scale === 1) return result;
  return { ...result, width: ruler.width, height: ruler.height, areas: result.areas.map((area) => ({ ...area, ...onFile(area, ruler) })), peakAt: result.peakAt && spotOnFile(result.peakAt, ruler) };
}

/** Rows that line up. They stay fractions, or the rounding would add up from band to band. */
export const bandsOnFile = (bands: readonly Band[], scale: number): Band[] => bands.map(({ a, b, rows }) => ({ a: a === null ? null : a / scale, b: b === null ? null : b / scale, rows: rows / scale }));
