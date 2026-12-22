// Turns a comparison into a picture.
import { changed, soft } from "./diff";

export type Look = "difference" | "mask" | "overlay";

type Colour = readonly [number, number, number];
/** The same four colours everywhere: before is cyan, after and changed are magenta. */
export const cyan: Colour = [0, 127, 168];
export const magenta: Colour = [214, 0, 108];
/** Both of them on top of each other. */
export const violet: Colour = [107, 64, 138];
const edge: Colour = [150, 196, 210];

const light = (data: Uint8ClampedArray, at: number) => data[at] * 0.299 + data[at + 1] * 0.587 + data[at + 2] * 0.114;

/**
 * - difference: the picture fades to a light grey, changed pixels stand out in magenta.
 * - mask: changed pixels white, everything else black.
 * - overlay: what both pictures share is grey. What is darker in the first one
 *   is cyan, what is darker in the second one magenta, and what is as light as
 *   before but of another colour violet. A shift shows as coloured edges.
 */
export function paint(look: Look, a: Uint8ClampedArray, b: Uint8ClampedArray, map: Uint8Array): Uint8ClampedArray<ArrayBuffer> {
  const picture = new Uint8ClampedArray(a.length);
  if (look === "mask") {
    for (let at = 0, i = 0; at < map.length; at += 1, i += 4) {
      const value = map[at] === changed ? 255 : 0;
      picture[i] = value;
      picture[i + 1] = value;
      picture[i + 2] = value;
      picture[i + 3] = 255;
    }
    return picture;
  }
  if (look === "difference") {
    for (let at = 0, i = 0; at < map.length; at += 1, i += 4) {
      const kind = map[at];
      if (kind === changed || kind === soft) {
        const colour = kind === changed ? magenta : edge;
        picture[i] = colour[0];
        picture[i + 1] = colour[1];
        picture[i + 2] = colour[2];
      } else {
        const grey = 255 - (255 - light(b, i)) * 0.3;
        picture[i] = grey;
        picture[i + 1] = grey;
        picture[i + 2] = grey + 1;
      }
      picture[i + 3] = 255;
    }
    return picture;
  }
  for (let at = 0, i = 0; at < map.length; at += 1, i += 4) {
    const one = light(a, i);
    const two = light(b, i);
    const step = one - two;
    // The brighter of the two is the paper, the darker one is printed on it.
    const paper = 34 + (Math.max(one, two) * 221) / 255;
    const part = Math.min(1, (Math.abs(step) / 255) * 1.6);
    const colour = step > 0 ? magenta : cyan;
    let red = paper + (colour[0] - paper) * part;
    let green = paper + (colour[1] - paper) * part;
    let blue = paper + (colour[2] - paper) * part;
    if (map[at] === changed && part < 0.5) {
      // How far the colour has turned, apart from getting lighter or darker.
      const turn = Math.max(Math.abs(a[i] - b[i] - step), Math.abs(a[i + 1] - b[i + 1] - step), Math.abs(a[i + 2] - b[i + 2] - step));
      const mix = (1 - part * 2) * Math.min(1, turn / 110);
      red += (violet[0] - red) * mix;
      green += (violet[1] - green) * mix;
      blue += (violet[2] - blue) * mix;
    }
    picture[i] = red;
    picture[i + 1] = green;
    picture[i + 2] = blue;
    picture[i + 3] = 255;
  }
  return picture;
}
