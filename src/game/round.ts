// A round is one screen and seven things that changed on it. Both follow from
// a single number, so a round can be sent as a link and drawn again anywhere.
import type { Area } from "../engine/areas";
import { type Change, type Scene, scenes } from "../scenes";

export const goal = 7;
export type Code = { scene: number; seed: number };
export type Round = Code & { screen: Scene; changes: readonly Change[] };

/** Numbers that look random and are the same for the same seed. */
export function randomFrom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function roundOf({ scene, seed }: Code): Round {
  const random = randomFrom(seed * 16 + scene);
  const screen = scenes[scene];
  const pool = [...screen.changes];
  for (let last = pool.length - 1; last > 0; last -= 1) {
    const other = Math.floor(random() * (last + 1));
    [pool[last], pool[other]] = [pool[other], pool[last]];
  }
  return { scene, seed, screen, changes: pool.slice(0, goal) };
}

/** "2-48213": the second screen with the changes that belong to 48213. */
export const codeOf = ({ scene, seed }: Code): string => `${scene + 1}-${seed}`;
export function readCode(text: string | null | undefined): Code | null {
  const found = /^([1-9])-(\d{1,7})$/.exec(text ?? "");
  const scene = Number(found?.[1]) - 1;
  return found && scenes[scene] ? { scene, seed: Number(found[2]) } : null;
}

/** Three rounds that are the same for everyone on the same day. */
export const daily = (now: number): number => (Math.floor(now / 86_400_000) * 7) % 90_000;
export const fresh = (): number => 1 + Math.floor(Math.random() * 99_999);

/** Names the areas that the engine found: each gets the change that lies closest to it. */
export function nameAreas(areas: readonly Area[], changes: readonly Change[], scale: number): (Change | undefined)[] {
  const left = new Set(changes);
  return areas.map((area) => {
    let best: Change | undefined;
    let nearest = Number.POSITIVE_INFINITY;
    for (const change of left) {
      const [x, y] = change.at;
      const away = distanceTo(area, x * scale, y * scale);
      if (away < nearest) {
        nearest = away;
        best = change;
      }
    }
    if (best) left.delete(best);
    return best;
  });
}

/** How far a point lies outside a box. 0 when it is inside. */
export const distanceTo = (box: { x: number; y: number; w: number; h: number }, x: number, y: number): number =>
  Math.hypot(Math.max(box.x - x, 0, x - (box.x + box.w)), Math.max(box.y - y, 0, y - (box.y + box.h)));

/** The area that a tap means, or -1 when it hit nothing. `reach` forgives a thick finger. */
export function hit(areas: readonly Area[], x: number, y: number, reach: number): number {
  let best = -1;
  let nearest = reach;
  areas.forEach((area, index) => {
    const away = distanceTo(area, x, y);
    if (away <= nearest) {
      nearest = away;
      best = index;
    }
  });
  return best;
}

/** 72 seconds as 1:12. */
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
