// Finds out whether one picture is the other one, moved a little.
//
// A single pixel is enough to make every letter on a page differ. Two passes
// find the move: the strengths of all edges per row and per column are slid
// along each other, which gives a few likely moves; then points on strong edges
// vote on them, so that real changes on the page do not get in the way.

export type Shift = {
  /** How far the contents of the second picture sit to the right of and below those of the first. */
  x: number;
  y: number;
  /** Share of the edge points that meet without the move, and with it. From 0 to 1. */
  before: number;
  after: number;
};

function brightness(data: Uint8ClampedArray): Uint8Array {
  const plane = new Uint8Array(data.length / 4);
  for (let at = 0, i = 0; at < plane.length; at += 1, i += 4) plane[at] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
  return plane;
}

/** Average strength of the edges that each row and each column has. */
function profiles(plane: Uint8Array, width: number, height: number): { rows: Float32Array; columns: Float32Array } {
  const rows = new Float32Array(height);
  const columns = new Float32Array(width);
  for (let y = 1; y < height; y += 1) {
    const row = y * width;
    let sum = 0;
    for (let x = 1; x < width; x += 1) {
      const at = row + x;
      sum += Math.abs(plane[at] - plane[at - width]);
      columns[x] += Math.abs(plane[at] - plane[at - 1]);
    }
    rows[y] = sum / width;
  }
  for (let x = 0; x < width; x += 1) columns[x] /= height;
  return { rows, columns };
}

/** The moves at which two profiles fit best: the deepest valleys of their difference, and no move at all. */
function likely(a: Float32Array, b: Float32Array, reach: number, count: number): number[] {
  const cost = new Float32Array(reach * 2 + 1);
  for (let move = -reach; move <= reach; move += 1) {
    const from = Math.max(0, -move);
    const to = Math.min(a.length, b.length - move);
    let sum = 0;
    for (let at = from; at < to; at += 1) sum += Math.abs(a[at] - b[at + move]);
    cost[move + reach] = to > from ? sum / (to - from) : Number.POSITIVE_INFINITY;
  }
  const valleys: number[] = [];
  for (let index = 0; index < cost.length; index += 1) {
    if (cost[index] <= (cost[index - 1] ?? Number.POSITIVE_INFINITY) && cost[index] <= (cost[index + 1] ?? Number.POSITIVE_INFINITY)) valleys.push(index);
  }
  valleys.sort((one, two) => cost[one] - cost[two]);
  return [...new Set([0, ...valleys.slice(0, count).map((index) => index - reach)])];
}

/** The strongest edge point of every tile of the picture. */
function landmarks(plane: Uint8Array, width: number, height: number): number[] {
  const tile = Math.max(6, Math.round(Math.sqrt((width * height) / 7000)));
  const points: number[] = [];
  for (let top = 1; top < height; top += tile) {
    for (let left = 1; left < width; left += tile) {
      let best = 23;
      let found = -1;
      for (let y = top; y < Math.min(height, top + tile); y += 1) {
        for (let x = left; x < Math.min(width, left + tile); x += 1) {
          const at = y * width + x;
          const strength = Math.abs(plane[at] - plane[at - 1]) + Math.abs(plane[at] - plane[at - width]);
          if (strength > best) {
            best = strength;
            found = at;
          }
        }
      }
      if (found >= 0) points.push(found);
    }
  }
  return points;
}

export function findShift(a: Uint8ClampedArray, b: Uint8ClampedArray, width: number, height: number): Shift | null {
  if (a.length !== width * height * 4 || b.length !== a.length || width < 8 || height < 8) return null;
  const one = brightness(a);
  const two = brightness(b);
  const points = landmarks(one, width, height);
  if (points.length < 24) return null;

  const share = (moveX: number, moveY: number): number => {
    let met = 0;
    let counted = 0;
    for (const at of points) {
      const x = (at % width) + moveX;
      const y = Math.floor(at / width) + moveY;
      if (x < 1 || y < 1 || x >= width || y >= height) continue;
      counted += 1;
      const there = y * width + x;
      // Both sides of the edge have to be the same, or an even background would agree with anything.
      if (Math.abs(one[at] - two[there]) <= 10 && Math.abs(one[at - 1] - two[there - 1]) <= 10 && Math.abs(one[at - width] - two[there - width]) <= 10) met += 1;
    }
    return counted * 2 < points.length ? 0 : met / counted;
  };
  const before = share(0, 0);
  // Pictures that agree already need no move.
  if (before > 0.9) return null;

  const mine = profiles(one, width, height);
  const theirs = profiles(two, width, height);
  const reach = (side: number) => Math.min(800, Math.floor(side * 0.4));
  const across = likely(mine.columns, theirs.columns, reach(width), 6);
  const down = likely(mine.rows, theirs.rows, reach(height), 6);
  let best = { x: 0, y: 0, after: before };
  for (const y of down) {
    for (const x of across) {
      const after = share(x, y);
      if (after > best.after) best = { x, y, after };
    }
  }
  if (!best.x && !best.y) return null;
  return best.after >= 0.55 && best.after - before >= 0.2 ? { ...best, before } : null;
}
