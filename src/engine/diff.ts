// Compares two pictures of the same size, pixel by pixel.

export type Box = { x: number; y: number; w: number; h: number };
export type Point = { x: number; y: number };

/** What became of a pixel. */
export const same = 0;
export const changed = 1;
/** Beyond the tolerance, but only the soft edge of a shape that is there in both pictures. */
export const soft = 2;
/** Beyond the tolerance, inside a zone that does not count. */
export const hidden = 3;
/** Nothing to compare: the other picture was moved away from here. */
export const outside = 4;

/**
 * "eye" weighs a change of colour the way people see it, "channel" takes the
 * red, green or blue that moved the most. Both run from 0 to 100, and a step
 * from black to white is 100 in both.
 */
export type Measure = "eye" | "channel";

export type DiffOptions = {
  /** Colours up to this far apart count as the same. 0 finds everything. */
  tolerance: number;
  measure: Measure;
  /** Leave out pixels that only smooth an edge. */
  ignoreSoft: boolean;
  /** Boxes that do not count. */
  zones?: readonly Box[];
  /** Boxes with nothing on the other side. */
  outside?: readonly Box[];
  /** Boxes that exist in one picture only, such as inserted rows: all of it is a change. */
  added?: readonly Box[];
};

export type Diff = {
  /** One entry per pixel: same, changed, soft, hidden or outside. */
  map: Uint8Array;
  /** For every changed pixel how far apart its two colours are, in halves of a percent and never less than it is. */
  power: Uint8Array;
  /** Pixels that counted: everything except zones and what is outside. */
  compared: number;
  changed: number;
  /** Beyond the tolerance, but left out because they only smooth an edge, and the strongest of them. */
  soft: number;
  softPeak: number;
  /** Not the same, but not beyond the tolerance either, and the strongest of them. */
  faint: number;
  faintPeak: number;
  /** Pixels that look alike, but let a different amount of the background through. */
  clear: number;
  /** Changed pixels that each zone keeps out of the result. */
  hidden: number[];
  /** Every pixel in a zone that is not the same, however little. */
  covered: number;
  /** The strongest change. When nothing counts, it is the strongest of what was left out. */
  peak: number;
  peakAt: Point | null;
  /** Average distance over all compared pixels. */
  mean: number;
  /** The same two figures for the colour channel that moved the most, from 0 to 255. */
  channel: { max: number; mean: number };
};

/** The YIQ distance between black and white, so that this step is 100. */
const full = 0.5053 * 255 * 255;

/** Squared distance between two colours as people see it. Kotsarenko and Ramos, 2010. */
function seen(r: number, g: number, b: number): number {
  const y = r * 0.29889531 + g * 0.58662247 + b * 0.11448223;
  const i = r * 0.59597799 - g * 0.2741761 - b * 0.32180189;
  const q = r * 0.21147017 - g * 0.52261711 + b * 0.31114694;
  return 0.5053 * y * y + 0.299 * i * i + 0.1957 * q * q;
}

/** How far apart two colours are, from 0 to 100. */
export function distance(a: ArrayLike<number>, b: ArrayLike<number>, measure: Measure = "eye"): number {
  const r = a[0] - b[0];
  const g = a[1] - b[1];
  const c = a[2] - b[2];
  if (measure === "channel") return (Math.max(Math.abs(r), Math.abs(g), Math.abs(c)) / 255) * 100;
  return Math.min(100, Math.sqrt(seen(r, g, c) / full) * 100);
}

/** Keeps a box inside a picture, on whole pixels. Null when nothing is left. */
export function inside(box: Box, width: number, height: number): Box | null {
  const x = Math.max(0, Math.round(box.x));
  const y = Math.max(0, Math.round(box.y));
  const right = Math.min(width, Math.round(box.x + box.w));
  const bottom = Math.min(height, Math.round(box.y + box.h));
  return right > x && bottom > y ? { x, y, w: right - x, h: bottom - y } : null;
}

/** `veil` marks the pixels where the two pictures are not equally transparent. */
export function diff(a: Uint8ClampedArray, b: Uint8ClampedArray, width: number, height: number, options: DiffOptions, veil: Uint8Array | null = null): Diff {
  const total = width * height;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new RangeError("A picture needs a whole width and height.");
  if (a.length !== total * 4 || b.length !== total * 4) throw new RangeError("Both pictures must have the size that was given.");
  const { tolerance, measure, ignoreSoft, zones = [] } = options;
  if (!(tolerance >= 0 && tolerance <= 100)) throw new RangeError("The tolerance goes from 0 to 100.");

  const map = new Uint8Array(total);
  const power = new Uint8Array(total);
  const cover = (box: Box, paint: (from: number, to: number) => void) => {
    const kept = inside(box, width, height);
    if (!kept) return;
    for (let y = kept.y; y < kept.y + kept.h; y += 1) paint(y * width + kept.x, y * width + kept.x + kept.w);
  };
  for (const box of options.outside ?? []) cover(box, (from, to) => map.fill(outside, from, to));

  // Which zone a pixel is in, counted from 1. Later zones lie on top.
  const zoneOf = zones.length ? new Uint16Array(total) : null;
  if (zoneOf) zones.forEach((box, index) => { cover(box, (from, to) => zoneOf.fill(index + 1, from, to)); });
  const extra = options.added?.length ? new Uint8Array(total) : null;
  if (extra) for (const box of options.added ?? []) cover(box, (from, to) => extra.fill(1, from, to));

  const words = (data: Uint8ClampedArray) => (data.byteOffset % 4 ? new Uint32Array(data.slice().buffer) : new Uint32Array(data.buffer, data.byteOffset, total));
  const one = words(a);
  const two = words(b);
  const byEye = measure === "eye";
  // Compared without a square root: only pixels that differ at all pay for one.
  const limit = byEye ? full * (tolerance / 100) ** 2 : (tolerance / 100) * 255;
  const percentOf = byEye ? (strength: number) => Math.min(100, Math.sqrt(strength / full) * 100) : (strength: number) => (strength / 255) * 100;

  const kept = zones.map(() => 0);
  let compared = 0;
  let changes = 0;
  let edges = 0;
  let faint = 0;
  let clear = 0;
  let covered = 0;
  let sum = 0;
  let most = 0;
  let sumOfMost = 0;
  let peak = 0;
  let peakAt = -1;
  let softPeak = 0;
  let faintPeak = 0;
  /** The strongest pixel of those that do not count. */
  let restAt = -1;
  for (let at = 0, i = 0; at < total; at += 1, i += 4) {
    if (map[at] === outside) continue;
    const zone = zoneOf ? zoneOf[at] : 0;
    if (!zone) compared += 1;
    const forced = extra !== null && extra[at] === 1;
    if (one[at] === two[at] && !forced) {
      if (veil !== null && veil[at]) {
        if (zone) covered += 1;
        else clear += 1;
      }
      continue;
    }
    const r = a[i] - b[i];
    const g = a[i + 1] - b[i + 1];
    const c = a[i + 2] - b[i + 2];
    const channel = Math.max(Math.abs(r), Math.abs(g), Math.abs(c));
    const strength = byEye ? seen(r, g, c) : channel;
    if (zone) {
      covered += 1;
      if (strength > limit || forced) {
        map[at] = hidden;
        kept[zone - 1] += 1;
      }
      continue;
    }
    if (channel > most) most = channel;
    sumOfMost += channel;
    sum += byEye ? Math.sqrt(strength) : strength;
    if (!forced && strength <= limit) {
      faint += 1;
      if (strength > Math.max(faintPeak, softPeak)) restAt = at;
      if (strength > faintPeak) faintPeak = strength;
      continue;
    }
    const x = at % width;
    const y = (at - x) / width;
    if (!forced && ignoreSoft && edged(a, b, x, y, width, height) && (smooths(one, two, a, x, y, width, height) || smooths(two, one, b, x, y, width, height))) {
      map[at] = soft;
      edges += 1;
      if (strength > Math.max(faintPeak, softPeak)) restAt = at;
      if (strength > softPeak) softPeak = strength;
      continue;
    }
    map[at] = changed;
    power[at] = Math.min(200, Math.ceil(percentOf(strength) * 2));
    changes += 1;
    if (strength > peak) {
      peak = strength;
      peakAt = at;
    }
  }
  const top = changes ? peakAt : restAt;
  return {
    map,
    power,
    compared,
    changed: changes,
    soft: edges,
    softPeak: percentOf(softPeak),
    faint,
    faintPeak: percentOf(faintPeak),
    clear,
    hidden: kept,
    covered,
    peak: percentOf(changes ? peak : Math.max(softPeak, faintPeak)),
    peakAt: top < 0 ? null : { x: top % width, y: Math.floor(top / width) },
    mean: compared ? ((sum / compared) * 100) / (byEye ? Math.sqrt(full) : 255) : 0,
    channel: { max: most, mean: compared ? sumOfMost / compared : 0 },
  };
}

/** The step from the darkest to the brightest pixel among a pixel and its neighbours. */
function contrast(data: Uint8ClampedArray, x: number, y: number, width: number, height: number): number {
  let low = 255;
  let high = 0;
  for (let row = Math.max(y - 1, 0); row <= Math.min(y + 1, height - 1); row += 1) {
    for (let column = Math.max(x - 1, 0); column <= Math.min(x + 1, width - 1); column += 1) {
      const i = (row * width + column) * 4;
      const light = data[i] * 0.29889531 + data[i + 1] * 0.58662247 + data[i + 2] * 0.11448223;
      if (light < low) low = light;
      if (light > high) high = light;
    }
  }
  return high - low;
}

/**
 * Whether both pictures have an edge here, about as strong as each other.
 * Around a line or a letter that is new, the other picture is even: its
 * smoothed pixels belong to the change.
 */
function edged(a: Uint8ClampedArray, b: Uint8ClampedArray, x: number, y: number, width: number, height: number): boolean {
  const one = contrast(a, x, y, width, height);
  const two = contrast(b, x, y, width, height);
  return Math.min(one, two) * 3 >= Math.max(one, two);
}

/**
 * True when a pixel only smooths the edge of a shape. Such a pixel has a darker
 * and a brighter neighbour, few neighbours of its own brightness, and the
 * darkest or the brightest one lies in an even surface that both pictures
 * have. After Vytautas Vyšniauskas, "Anti-aliased Pixel and Intensity Slope
 * Detector", 2009.
 */
function smooths(own: Uint32Array, other: Uint32Array, data: Uint8ClampedArray, x: number, y: number, width: number, height: number): boolean {
  const left = Math.max(x - 1, 0);
  const right = Math.min(x + 1, width - 1);
  const top = Math.max(y - 1, 0);
  const bottom = Math.min(y + 1, height - 1);
  const at = (y * width + x) * 4;
  const light = data[at] * 0.29889531 + data[at + 1] * 0.58662247 + data[at + 2] * 0.11448223;
  // The rim of the picture stands in for one even neighbour.
  let even = left === x || right === x || top === y || bottom === y ? 1 : 0;
  let darkest = 0;
  let brightest = 0;
  let dark = -1;
  let bright = -1;
  for (let row = top; row <= bottom; row += 1) {
    for (let column = left; column <= right; column += 1) {
      if (row === y && column === x) continue;
      const near = row * width + column;
      const i = near * 4;
      const step = data[i] * 0.29889531 + data[i + 1] * 0.58662247 + data[i + 2] * 0.11448223 - light;
      if (Math.abs(step) < 0.01) {
        even += 1;
        if (even > 2) return false;
      } else if (step < darkest) {
        darkest = step;
        dark = near;
      } else if (step > brightest) {
        brightest = step;
        bright = near;
      }
    }
  }
  if (dark < 0 || bright < 0) return false;
  return (surface(own, dark, width, height) && surface(other, dark, width, height)) || (surface(own, bright, width, height) && surface(other, bright, width, height));
}

/** Whether at least three neighbours have exactly the colour of this pixel. */
function surface(pixels: Uint32Array, at: number, width: number, height: number): boolean {
  const x = at % width;
  const y = (at - x) / width;
  let alike = x === 0 || y === 0 || x === width - 1 || y === height - 1 ? 1 : 0;
  for (let row = Math.max(y - 1, 0); row <= Math.min(y + 1, height - 1); row += 1) {
    for (let column = Math.max(x - 1, 0); column <= Math.min(x + 1, width - 1); column += 1) {
      const near = row * width + column;
      if (near === at || pixels[near] !== pixels[at]) continue;
      alike += 1;
      if (alike > 2) return true;
    }
  }
  return false;
}
