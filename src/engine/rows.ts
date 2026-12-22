// Lines up two pictures like two versions of a text, with rows of pixels as its
// lines: when a banner was added at the top, everything below it moved down but
// did not change.

/** Consecutive rows that belong together. A null side has no such rows: they were added or removed. */
export type Band = { a: number | null; b: number | null; rows: number };

export type Lining = {
  bands: Band[];
  /** Rows that are the same on both sides without and with lining up. */
  before: number;
  after: number;
  /** Rows that only the second or only the first picture has. */
  added: number;
  removed: number;
};

/** One number for every row of a picture. Rows with the same number look the same. */
export function printsOf(data: Uint8ClampedArray, width: number, height: number, columns = width): Float64Array {
  const prints = new Float64Array(height);
  const words = data.byteOffset % 4 ? new Uint32Array(data.slice().buffer) : new Uint32Array(data.buffer, data.byteOffset, width * height);
  for (let y = 0; y < height; y += 1) {
    let one = 0x811c9dc5;
    let two = 0x1000193;
    for (let at = y * width, end = at + columns; at < end; at += 1) {
      one = Math.imul(one ^ words[at], 0x01000193);
      two = Math.imul(two + words[at], 0x5bd1e995) ^ (two >>> 13);
    }
    // 32 bits of one and 20 of the other still fit in a whole number.
    prints[y] = (one >>> 0) * 0x100000 + (two >>> 12);
  }
  return prints;
}

/** One number for every stretch of `length` rows. Single rows repeat a lot, stretches hardly ever do. */
function stretches(prints: Float64Array, length: number): Float64Array {
  if (length < 2) return prints;
  const joined = new Float64Array(Math.max(0, prints.length - length + 1));
  for (let start = 0; start < joined.length; start += 1) {
    let one = 0x811c9dc5;
    let two = 0x1000193;
    for (let at = start; at < start + length; at += 1) {
      const low = prints[at] % 0x100000000;
      const high = Math.floor(prints[at] / 0x100000000);
      one = Math.imul(one ^ low, 0x01000193) ^ high;
      two = Math.imul(two + low, 0x5bd1e995) ^ (two >>> 13);
    }
    joined[start] = (one >>> 0) * 0x100000 + (two >>> 12);
  }
  return joined;
}

/** Pairs of rows that occur exactly once on each side, in an order both sides agree on. */
function anchors(a: Float64Array, b: Float64Array): [number, number][] {
  const count = (list: Float64Array) => {
    const at = new Map<number, number>();
    // A second occurrence spoils a row as a landmark.
    list.forEach((print, index) => { at.set(print, at.has(print) ? -1 : index); });
    return at;
  };
  const there = count(b);
  const pairs: [number, number][] = [];
  for (const [print, index] of count(a)) {
    const other = there.get(print);
    if (index >= 0 && other !== undefined && other >= 0) pairs.push([index, other]);
  }
  pairs.sort((one, two) => one[0] - two[0]);
  // The longest run of pairs that also goes down on the other side.
  const tails: number[] = [];
  const previous = new Int32Array(pairs.length).fill(-1);
  pairs.forEach(([, other], index) => {
    let low = 0;
    let high = tails.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (pairs[tails[middle]][1] < other) low = middle + 1;
      else high = middle;
    }
    if (low) previous[index] = tails[low - 1];
    tails[low] = index;
  });
  const kept: [number, number][] = [];
  for (let index = tails.at(-1) ?? -1; index >= 0; index = previous[index]) kept.push(pairs[index]);
  return kept.reverse();
}

export function lineUp(a: Float64Array, b: Float64Array): Lining {
  const bands: Band[] = [];
  const push = (from: number | null, other: number | null, rows: number) => {
    if (rows <= 0) return;
    const last = bands.at(-1);
    const carriesOn = (side: number | null, next: number | null) => (side === null) === (next === null) && (side === null || (last !== undefined && side + last.rows === next));
    if (last && carriesOn(last.a, from) && carriesOn(last.b, other)) last.rows += rows;
    else bands.push({ a: from, b: other, rows });
  };
  let i = 0;
  let j = 0;
  /** Everything up to the next landmark: equal rows from both ends, and what is left in between. */
  const fill = (toA: number, toB: number) => {
    let head = 0;
    while (i + head < toA && j + head < toB && a[i + head] === b[j + head]) head += 1;
    let tail = 0;
    while (toA - tail > i + head && toB - tail > j + head && a[toA - tail - 1] === b[toB - tail - 1]) tail += 1;
    const restA = toA - tail - i - head;
    const restB = toB - tail - j - head;
    const both = Math.min(restA, restB);
    push(i, j, head);
    push(i + head, j + head, both);
    push(i + head + both, null, restA - both);
    push(null, j + head + both, restB - both);
    push(toA - tail, toB - tail, tail);
    i = toA;
    j = toB;
  };
  const length = Math.max(1, Math.min(8, Math.floor(Math.min(a.length, b.length) / 8)));
  for (const [atA, atB] of anchors(stretches(a, length), stretches(b, length))) {
    if (atA < i || atB < j) continue;
    fill(atA, atB);
    let run = 0;
    while (atA + run < a.length && atB + run < b.length && a[atA + run] === b[atB + run]) run += 1;
    push(atA, atB, run);
    i = atA + run;
    j = atB + run;
  }
  fill(a.length, b.length);

  const alike = (from: number, other: number, rows: number) => {
    let count = 0;
    for (let row = 0; row < rows; row += 1) if (a[from + row] === b[other + row]) count += 1;
    return count;
  };
  const before = alike(0, 0, Math.min(a.length, b.length));
  const after = bands.reduce((sum, band) => sum + (band.a === null || band.b === null ? 0 : alike(band.a, band.b, band.rows)), 0);
  const only = (side: "a" | "b") => bands.reduce((sum, band) => sum + (band[side === "a" ? "b" : "a"] === null ? band.rows : 0), 0);
  return { bands, before, after, added: only("b"), removed: only("a") };
}

/** Whether lining up is worth offering: many more rows meet, and the picture stays in few pieces. */
export function worthwhile(lining: Lining): boolean {
  const { bands, before, after, added, removed } = lining;
  const rows = bands.reduce((sum, band) => sum + band.rows, 0);
  return added + removed > 0 && after - before >= Math.max(16, rows * 0.08) && bands.filter((band) => band.a === null || band.b === null).length <= 40;
}
