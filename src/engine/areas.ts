// Puts changed pixels together into areas that a person can go through one by one.
import { type Box, changed } from "./diff";

export type Area = Box & {
  /** Changed pixels in it. */
  pixels: number;
  /** How far apart the two colours of its strongest pixel are, from 0 to 100. */
  peak: number;
};
export type Areas = {
  /** In reading order: from top to bottom, and from left to right within a line. */
  list: Area[];
  /** Areas beyond the limit, which are only counted. The smallest ones are left out first. */
  more: number;
};

/**
 * Changed pixels that lie `join` pixels or less apart, in any direction, belong
 * to one area. One pass over the rows: every column remembers which area it saw
 * last and where, and areas that turn out to touch are united. `power` holds the
 * strength of each changed pixel in halves of a percent.
 */
export function areasOf(map: Uint8Array, width: number, height: number, join: number, power: Uint8Array, limit = 600): Areas {
  const reach = Math.max(1, Math.round(join));
  const seenAt = new Int32Array(width).fill(-1_000_000_000);
  const seenIn = new Int32Array(width);
  const parent: number[] = [];
  const left: number[] = [];
  const right: number[] = [];
  const top: number[] = [];
  const bottom: number[] = [];
  const pixels: number[] = [];
  const peaks: number[] = [];

  const rootOf = (label: number): number => {
    let at = label;
    while (parent[at] !== at) {
      parent[at] = parent[parent[at]];
      at = parent[at];
    }
    return at;
  };
  const unite = (a: number, b: number): number => {
    const keep = Math.min(a, b);
    const drop = Math.max(a, b);
    if (keep === drop) return keep;
    parent[drop] = keep;
    left[keep] = Math.min(left[keep], left[drop]);
    right[keep] = Math.max(right[keep], right[drop]);
    top[keep] = Math.min(top[keep], top[drop]);
    bottom[keep] = Math.max(bottom[keep], bottom[drop]);
    pixels[keep] += pixels[drop];
    peaks[keep] = Math.max(peaks[keep], peaks[drop]);
    return keep;
  };

  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    let x = 0;
    while (x < width) {
      if (map[row + x] !== changed) {
        x += 1;
        continue;
      }
      // One stretch of the row, small gaps included.
      const start = x;
      let end = x;
      let count = 0;
      let peak = 0;
      for (; x < width && x - end <= reach; x += 1) {
        if (map[row + x] !== changed) continue;
        end = x;
        count += 1;
        if (power[row + x] > peak) peak = power[row + x];
      }
      let label = -1;
      const from = Math.max(0, start - reach);
      const to = Math.min(width - 1, end + reach);
      for (let column = from; column <= to; column += 1) {
        if (y - seenAt[column] > reach) continue;
        const found = rootOf(seenIn[column]);
        label = label < 0 ? found : unite(label, found);
      }
      if (label < 0) {
        label = parent.length;
        parent.push(label);
        left.push(start);
        right.push(end);
        top.push(y);
        bottom.push(y);
        pixels.push(count);
        peaks.push(peak);
      } else {
        left[label] = Math.min(left[label], start);
        right[label] = Math.max(right[label], end);
        bottom[label] = y;
        pixels[label] += count;
        peaks[label] = Math.max(peaks[label], peak);
      }
      seenAt.fill(y, start, end + 1);
      seenIn.fill(label, start, end + 1);
      x = end + 1;
    }
  }

  const all: Area[] = [];
  for (let label = 0; label < parent.length; label += 1) {
    if (parent[label] === label) all.push({ x: left[label], y: top[label], w: right[label] - left[label] + 1, h: bottom[label] - top[label] + 1, pixels: pixels[label], peak: peaks[label] / 2 });
  }
  if (all.length <= limit) return { list: inReadingOrder(all), more: 0 };
  all.sort((a, b) => b.pixels - a.pixels);
  return { list: inReadingOrder(all.slice(0, limit)), more: all.length - limit };
}

/** Sorts boxes the way a page is read. A box belongs to a line when its middle is above the line's bottom. */
export function inReadingOrder<T extends Box>(boxes: readonly T[]): T[] {
  const waiting = [...boxes].sort((a, b) => a.y - b.y || a.x - b.x);
  const sorted: T[] = [];
  while (waiting.length) {
    const floor = waiting[0].y + waiting[0].h;
    const line: T[] = [];
    // Sorted by their top edge, so the first box that starts below the line ends the search.
    for (let index = 0; index < waiting.length && waiting[index].y < floor; ) {
      if (waiting[index].y + waiting[index].h / 2 <= floor) line.push(...waiting.splice(index, 1));
      else index += 1;
    }
    sorted.push(...line.sort((a, b) => a.x - b.x || a.y - b.y));
  }
  return sorted;
}

/** How far a point lies outside a box. 0 when it is inside. */
export const distanceTo = (box: Box, x: number, y: number): number => Math.hypot(Math.max(box.x - x, 0, x - (box.x + box.w)), Math.max(box.y - y, 0, y - (box.y + box.h)));

/**
 * The box that a tap means, or -1 when it hit nothing. `reach` forgives a thick
 * finger. Of several boxes on top of each other it is the smallest.
 */
export function hit(boxes: readonly Box[], x: number, y: number, reach: number): number {
  let best = -1;
  let nearest = reach;
  boxes.forEach((box, index) => {
    const away = distanceTo(box, x, y);
    if (away > nearest) return;
    if (away === nearest && best >= 0 && box.w * box.h > boxes[best].w * boxes[best].h) return;
    nearest = away;
    best = index;
  });
  return best;
}
