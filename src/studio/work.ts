// Everything the workspace holds, and every way to change it. All of it is
// replaced rather than changed in place, so any step can be undone.
import type { Area } from "../engine/areas";
import { type Settings as Compare, usual } from "../engine/compare";
import type { Box } from "../engine/diff";
import { type Align, unmoved } from "../engine/frame";
import { byName, keyOf, match, type Side } from "../engine/match";
import type { Band } from "../engine/rows";

/** A picture by name. Its pixels are kept elsewhere, under its id. */
export type Picture = {
  id: string;
  name: string;
  /** A built-in picture: it is drawn again whenever it is needed. */
  scene?: string;
};
export type Zone = { id: string; box: Box };
export type Pair = {
  id: string;
  name: string;
  a: Picture | null;
  b: Picture | null;
  align: Align;
  zones: readonly Zone[];
  /** The offer to align was answered. It is not made again. */
  settled?: boolean;
};
export type Loose = Picture & { side: Side | null; path: string };
export type Settings = Compare & { background: "white" | "black" };
export type Work = {
  settings: Settings;
  pairs: readonly Pair[];
  /** Pictures of a set that found no partner. */
  loose: readonly Loose[];
  /** The built-in example, untouched. The first picture that arrives takes its place. */
  sample?: boolean;
};

export const defaults: Settings = { ...usual, background: "white" };
export const nothing: Work = { settings: defaults, pairs: [], loose: [] };
let count = 0;
export const makeId = (): string => {
  count += 1;
  return `${Date.now().toString(36)}-${count.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
};
export const newPair = (name: string, a: Picture | null, b: Picture | null): Pair => ({ id: makeId(), name, a, b, align: unmoved, zones: [] });
export const isWhole = (pair: Pair | undefined): pair is Pair & { a: Picture; b: Picture } => Boolean(pair?.a && pair.b);
export const isSet = (work: Work): boolean => work.pairs.length > 1 || work.loose.length > 0;
/** "shots/home.png" without its folder and its ending. */
export const stem = (name: string): string => name.replace(/^.*[\\/]/, "").replace(/(.)\.[a-z0-9]{2,5}$/i, "$1") || name;

const touched = ({ sample: _, ...work }: Work): Work => work;
export const changePair = (work: Work, id: string, change: (pair: Pair) => Pair): Work => ({ ...work, pairs: work.pairs.map((pair) => (pair.id === id ? change(pair) : pair)) });

/** Puts a picture on one side. Whatever was measured on the old picture starts over, zones stay. */
export function setSide(work: Work, id: string | null, side: Side, picture: Picture): { work: Work; open: string } {
  const pair = work.pairs.find((one) => one.id === id);
  if (!pair || work.sample) {
    const made = newPair(stem(picture.name), side === "a" ? picture : null, side === "b" ? picture : null);
    return { work: { ...touched(work), pairs: [made], loose: [] }, open: made.id };
  }
  return { work: changePair(touched(work), pair.id, (one) => ({ ...one, [side]: picture, name: one.a || one.b ? one.name : stem(picture.name), align: unmoved, settled: undefined })), open: pair.id };
}

export type Arrival = { picture: Picture; path: string; changedAt: number; side?: Side };
export type Placed = {
  work: Work;
  open: string | null;
  /** What became of the pictures: a new pair, one half of one, the missing half, a new later version, or a set. */
  what: "pair" | "half" | "filled" | "replaced" | "set";
  /** Differences that a test tool had left among the pictures. */
  skipped: number;
};

/** Finds a place for pictures that were opened, dropped or pasted without saying where they belong. */
export function place(work: Work, open: string | null, arrivals: readonly Arrival[]): Placed {
  const base = { ...nothing, settings: work.settings };
  const now = work.sample ? undefined : work.pairs.find((pair) => pair.id === open);
  if (arrivals.length === 1 && (now || !isSet(work) || work.sample)) {
    const [{ picture, side }] = arrivals;
    if (!now) return { ...setSide(base, null, side ?? "a", picture), what: "half", skipped: 0 };
    const missing = now.a ? (now.b ? null : "b") : "a";
    return { ...setSide(work, now.id, side ?? missing ?? "b", picture), what: missing ? "filled" : "replaced", skipped: 0 };
  }
  // After one folder was chosen for the earlier pictures, the next one is the other side of them.
  const given = arrivals.some(({ side }) => side);
  const known = new Map(arrivals.map((arrival) => [arrival.picture.id, arrival]));
  if (arrivals.length === 2 && !given && !(isSet(work) && !work.sample)) {
    const [found] = match(arrivals.map(({ picture, path }) => ({ id: picture.id, path }))).pairs;
    // Without a hint in the names the file that is older goes first.
    const [one, two] = found ? [known.get(found.a), known.get(found.b)] : [...arrivals].sort((x, y) => x.changedAt - y.changedAt || byName(x.path, y.path));
    if (one && two) {
      const pair = newPair(found?.name.split("/").at(-1) || stem(two.picture.name), one.picture, two.picture);
      return { work: { ...base, pairs: [pair] }, open: pair.id, what: "pair", skipped: 0 };
    }
  }

  const before = work.sample || !isSet(work) ? base : touched(work);
  const waiting = before.loose.map((picture) => ({ picture, path: picture.path, changedAt: 0, side: (given && picture.side) || undefined }));
  const all = new Map([...waiting, ...arrivals].map((arrival) => [arrival.picture.id, arrival]));
  const { pairs, loose, skipped } = match([...all.values()].map(({ picture, path, side }) => ({ id: picture.id, path, side })));
  const pictureOf = (id: string): Picture => {
    const { id: own, name, scene } = (all.get(id) as Arrival).picture;
    return scene ? { id: own, name, scene } : { id: own, name };
  };
  // The same names again are new versions of pictures that are already here.
  const existing = new Map(before.pairs.map((pair) => [keyOf(pair.name), pair]));
  const update = (name: string, change: Partial<Pick<Pair, "a" | "b">>): boolean => {
    const pair = existing.get(keyOf(name));
    if (!pair) return false;
    existing.set(keyOf(name), { ...pair, ...change, align: unmoved, settled: undefined });
    return true;
  };
  const added: Pair[] = [];
  for (const { name, a, b } of pairs) if (!update(name, { a: pictureOf(a), b: pictureOf(b) })) added.push(newPair(name, pictureOf(a), pictureOf(b)));
  const left: Loose[] = [];
  for (const { id, side, name } of loose) {
    if (side && update(name, { [side]: pictureOf(id) })) continue;
    left.push({ ...pictureOf(id), side, path: (all.get(id) as Arrival).path });
  }
  const list = [...existing.values(), ...added].sort((one, two) => byName(one.name, two.name));
  return { work: { ...before, pairs: list, loose: left }, open: null, what: "set", skipped: skipped.length };
}

/** Two pictures without a partner become a pair. */
export function pairUp(work: Work, first: string, second: string): Work {
  const [one, two] = [first, second].map((id) => work.loose.find((picture) => picture.id === id));
  if (!one || !two || one === two) return work;
  const [a, b] = one.side === "b" || two.side === "a" ? [two, one] : [one, two];
  const strip = ({ id, name, scene }: Loose): Picture => (scene ? { id, name, scene } : { id, name });
  const pair = newPair(stem(b.name), strip(a), strip(b));
  return { ...work, loose: work.loose.filter((picture) => picture !== one && picture !== two), pairs: [...work.pairs, pair].sort((x, y) => byName(x.name, y.name)) };
}

/** Before becomes after. Zones stay on the same spot of the picture that now lies still. */
export function swap(pair: Pair): Pair {
  const { x, y } = pair.align;
  return { ...pair, a: pair.b, b: pair.a, align: { ...pair.align, x: -x || 0, y: -y || 0 }, zones: x || y ? pair.zones.map((zone) => ({ ...zone, box: { ...zone.box, x: zone.box.x - x, y: zone.box.y - y } })) : pair.zones };
}

const air = 4;
/** The zone that takes an area out of the result, with a little room for next time. */
export const zoneAround = ({ x, y, w, h }: Area | Box): Zone => ({ id: makeId(), box: { x: x - air, y: y - air, w: w + 2 * air, h: h + 2 * air } });

/** The same zone on every pair of the set that does not have it yet. */
export function zoneEverywhere(work: Work, { box }: Zone): Work {
  const has = (pair: Pair) => pair.zones.some((zone) => zone.box.x === box.x && zone.box.y === box.y && zone.box.w === box.w && zone.box.h === box.h);
  return { ...work, pairs: work.pairs.map((pair) => (has(pair) ? pair : { ...pair, zones: [...pair.zones, { id: makeId(), box }] })) };
}

/** Moves zones along when rows are inserted into the frame, or taken out again. */
export function moveZones(zones: readonly Zone[], bands: readonly Band[], opened: boolean): readonly Zone[] {
  const places: { plain: number; open: number; rows: number }[] = [];
  let open = 0;
  for (const band of bands) {
    if (band.a !== null) places.push({ plain: band.a, open, rows: band.rows });
    open += band.rows;
  }
  const [from, to] = opened ? (["plain", "open"] as const) : (["open", "plain"] as const);
  return zones.map((zone) => {
    const middle = zone.box.y + zone.box.h / 2;
    const spot = places.findLast((one) => one[from] <= middle);
    return spot && spot[from] !== spot[to] ? { ...zone, box: { ...zone.box, y: zone.box.y + spot[to] - spot[from] } } : zone;
  });
}

/** Ids of all pictures that are in use. */
export const picturesOf = ({ pairs, loose }: Work): Picture[] => [...pairs.flatMap(({ a, b }) => [a, b].filter((picture) => picture !== null)), ...loose];
