// Lays pictures that may be transparent on an even background.
import type { Frames } from "./bench";

/**
 * Changes both pictures in place. Gives a map with a 1 wherever one of them
 * lets more of the background through than the other, or null when that is
 * nowhere: white and nothing at all look alike on white, but are not the same.
 */
export function flatten({ a, b, width, height, ground }: Frames): Uint8Array | null {
  if (ground === undefined) return null;
  const total = width * height;
  const [one, two] = [a, b].map((data) => new Uint32Array(data.buffer, data.byteOffset, total));
  const lay = (data: Uint8ClampedArray, i: number) => {
    const part = data[i + 3] / 255;
    if (part === 1) return;
    for (let channel = i; channel < i + 3; channel += 1) data[channel] = ground + (data[channel] - ground) * part;
    data[i + 3] = 255;
  };
  let veil: Uint8Array | null = null;
  for (let at = 0; at < total; at += 1) {
    const [thin, thick] = [one[at] >>> 24, two[at] >>> 24];
    if ((thin & thick) === 255) continue;
    if (thin !== thick) {
      veil ??= new Uint8Array(total);
      veil[at] = 1;
    }
    lay(a, at * 4);
    lay(b, at * 4);
  }
  return veil;
}
