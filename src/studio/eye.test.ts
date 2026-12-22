import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Eye } from "./eye";
import { fit, lookAt } from "./camera";

const picture = { width: 1280, height: 920 };
const box = { x: 900, y: 500, w: 60, h: 54 };

let frames: ((now: number) => void)[] = [];
/** Lets the flight that is under way arrive. */
const arrive = () => {
  while (frames.length) for (const frame of frames.splice(0)) frame(performance.now() + 10_000);
};

beforeEach(() => {
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (frame: (now: number) => void) => frames.push(frame));
  vi.stubGlobal("cancelAnimationFrame", () => {
    frames = [];
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

test("shows the whole picture, also when the window changes", () => {
  const eye = new Eye();
  eye.measure({ picture, room: { width: 800, height: 600 } });
  expect(eye.camera).toEqual(fit(picture, { width: 800, height: 600 }));
  eye.measure({ room: { width: 390, height: 300 } });
  expect(eye.camera).toEqual(fit(picture, { width: 390, height: 300 }));
  expect(eye.larger).toBe(false);
});

test("keeps an area in sight when the window changes, on the way to it and afterwards", () => {
  const eye = new Eye();
  eye.measure({ picture, room: { width: 800, height: 600 } });
  eye.look(box);
  eye.measure({ room: { width: 390, height: 300 } });
  arrive();
  expect(eye.camera).toEqual(lookAt(box, picture, { width: 390, height: 300 }));
  eye.measure({ room: { width: 390, height: 500 } });
  expect(eye.camera).toEqual(lookAt(box, picture, { width: 390, height: 500 }));
});

test("leaves the place alone that somebody chose, until another picture comes", () => {
  const eye = new Eye();
  eye.measure({ picture, room: { width: 800, height: 600 } });
  eye.zoom(4, { x: 400, y: 300 });
  const { zoom } = eye.camera;
  eye.measure({ room: { width: 700, height: 500 } });
  expect(eye.camera.zoom).toBe(zoom);
  expect(eye.move(10, 0)).toBe(true);
  eye.measure({ picture: { width: 400, height: 300 } });
  expect(eye.camera).toEqual(fit({ width: 400, height: 300 }, { width: 700, height: 500 }));
});

test("counts every key, however quickly one follows the other", () => {
  const eye = new Eye();
  eye.measure({ picture, room: { width: 800, height: 600 } });
  const start = eye.camera.zoom;
  // 0.61, 0.75, 1, 1.5 and 2, without waiting for the picture to arrive anywhere.
  for (let press = 0; press < 4; press += 1) eye.step(1);
  expect(eye.camera.zoom).toBe(start);
  expect(eye.larger).toBe(true);
  expect(eye.move(50, 0, true)).toBe(true);
  expect(eye.move(50, 0, true)).toBe(true);
  arrive();
  expect(eye.camera.zoom).toBe(2);
  expect(eye.camera.x).toBeCloseTo(400 - 640 * 2 + 100);
  // Back again: at the end the whole picture fits, and the keys no longer move it.
  for (let press = 0; press < 4; press += 1) eye.step(-1);
  expect(eye.larger).toBe(false);
});

test("stops where a pointer takes hold of it", () => {
  const eye = new Eye();
  eye.measure({ picture, room: { width: 800, height: 600 } });
  eye.step(1);
  eye.step(1);
  frames.splice(0)[0](performance.now() + 80);
  const { zoom } = eye.camera;
  expect(zoom).toBeLessThan(1);
  expect(eye.move(5, 5)).toBe(true);
  arrive();
  expect(eye.camera.zoom).toBe(zoom);
});
