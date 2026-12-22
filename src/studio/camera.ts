// Where the picture lies under the window of the stage. A point of the picture
// at (x, y) appears at (x * zoom + camera.x, y * zoom + camera.y).
import type { Box } from "../engine/diff";
import type { Size } from "../engine/frame";

export type Camera = { zoom: number; x: number; y: number };
export type Point = { x: number; y: number };

export const smallest = 0.05;
export const largest = 32;
/** What stays free around the picture. On a phone every bit of the window belongs to it. */
const rimOf = ({ width }: Size): number => (width < 600 ? 8 : 18);
const steps = [0.05, 0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 32];
const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

export const toPicture = (camera: Camera, point: Point): Point => ({ x: (point.x - camera.x) / camera.zoom, y: (point.y - camera.y) / camera.zoom });
export const toWindow = (camera: Camera, point: Point): Point => ({ x: point.x * camera.zoom + camera.x, y: point.y * camera.zoom + camera.y });

/** Keeps the picture in the window: centred while it is smaller, never pulled past its rim while it is larger. */
export function hold(camera: Camera, picture: Size, room: Size): Camera {
  const rim = rimOf(room);
  const along = (at: number, side: number, window: number): number => {
    const long = side * camera.zoom;
    return long + 2 * rim <= window ? (window - long) / 2 : clamp(at, window - long - rim, rim);
  };
  return { zoom: camera.zoom, x: along(camera.x, picture.width, room.width), y: along(camera.y, picture.height, room.height) };
}

/**
 * The whole picture. A small one is shown at a whole multiple, so that its
 * pixels stay even squares; a very tall one, such as a whole web page, fills
 * the width and starts at its top.
 */
export function fit(picture: Size, room: Size): Camera {
  const rim = rimOf(room);
  const across = Math.max(1, room.width - 2 * rim) / picture.width;
  const down = Math.max(1, room.height - 2 * rim) / picture.height;
  let zoom = Math.min(across, down);
  if (zoom < 1 && zoom < across * 0.3) zoom = Math.min(1, across * 0.6);
  if (zoom >= 2) zoom = Math.min(8, Math.floor(zoom));
  return hold({ zoom: clamp(zoom, smallest, largest), x: 0, y: rim }, picture, room);
}

/** Zooms while the point under the pointer stays where it is. */
export function zoomAt(camera: Camera, zoom: number, point: Point, picture: Size, room: Size): Camera {
  const next = clamp(zoom, smallest, largest);
  const ratio = next / camera.zoom;
  return hold({ zoom: next, x: point.x - (point.x - camera.x) * ratio, y: point.y - (point.y - camera.y) * ratio }, picture, room);
}

/** The next step up or down from a zoom that may lie between two steps. */
export function step(zoom: number, direction: 1 | -1): number {
  const next = direction > 0 ? steps.find((value) => value > zoom * 1.01) : steps.findLast((value) => value < zoom * 0.99);
  return next ?? clamp(zoom, smallest, largest);
}

/** A look at one area with some of its surroundings, never closer than its pixels need. */
export function lookAt(box: Box, picture: Size, room: Size): Camera {
  const whole = fit(picture, room).zoom;
  const close = Math.min((room.width * 0.55) / Math.max(24, box.w), (room.height * 0.55) / Math.max(24, box.h));
  const zoom = clamp(close, whole, Math.max(whole, 6));
  return hold({ zoom, x: room.width / 2 - (box.x + box.w / 2) * zoom, y: room.height / 2 - (box.y + box.h / 2) * zoom }, picture, room);
}

/** Between two looks, for flying there. Zooms evenly for the eye. */
export function between(from: Camera, to: Camera, share: number, room: Size): Camera {
  const zoom = from.zoom * (to.zoom / from.zoom) ** share;
  const middle = { x: room.width / 2, y: room.height / 2 };
  const [a, b] = [toPicture(from, middle), toPicture(to, middle)];
  const x = a.x + (b.x - a.x) * share;
  const y = a.y + (b.y - a.y) * share;
  return { zoom, x: middle.x - x * zoom, y: middle.y - y * zoom };
}
