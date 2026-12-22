// Work that the app brings along: one pair to start with, the rounds of the
// game, and a set of twenty-four pairs.
import type { Code } from "@/game/round";
import { codeOf } from "@/game/round";
import { scenes, wall } from "@/scenes";
import { makeId, newPair, nothing, type Picture, type Work } from "./work";

const picture = (name: string, scene: string, path?: string): Picture => ({ id: makeId(), name, scene, ...(path ? { path } : {}) });

/** The clock in the corner of the example, in pixels of the picture. */
const clock = { x: 1084, y: 24, w: 96, h: 40 };

export function example(): Work {
  const pair = newPair("tonight", picture("tonight-1.4.png", "example/tonight/a"), picture("tonight-1.5.png", "example/tonight/b"));
  return { ...nothing, sample: true, pairs: [{ ...pair, zones: [{ id: makeId(), box: clock }] }] };
}

/** A pair from the game on the home page. */
export function roundWork(code: Code): Work {
  const { id } = scenes[code.scene];
  const key = `round/${codeOf(code)}`;
  return { ...nothing, sample: true, pairs: [newPair(id, picture(`${id}-before.png`, `${key}/a`), picture(`${id}-after.png`, `${key}/b`))] };
}

/** The wall of the home page, as two folders of pictures. */
export function setWork(): Work {
  return { ...nothing, sample: true, pairs: wall.map(({ file }, index) => newPair(file, picture(`${file}.png`, `wall/${index}/a`, `1.4/${file}.png`), picture(`${file}.png`, `wall/${index}/b`, `1.5/${file}.png`))) };
}
