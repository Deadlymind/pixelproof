import type { Box } from "../engine/diff";
import type { Size } from "../engine/frame";

/** The part of a picture to show for an area: the area with some of its surroundings, in the shape of the frame it is shown in. */
export function cropOf(area: Box, shape: number, picture: Size): Box {
  const air = Math.max(6, Math.max(area.w, area.h) * 0.18);
  let w = Math.max(area.w + 2 * air, (area.h + 2 * air) * shape);
  let h = w / shape;
  if (h > picture.height) [w, h] = [picture.height * shape, picture.height];
  if (w > picture.width) [w, h] = [picture.width, picture.width / shape];
  const keep = (at: number, side: number, whole: number) => (side >= whole ? (whole - side) / 2 : Math.min(whole - side, Math.max(0, at)));
  return { x: keep(area.x + area.w / 2 - w / 2, w, picture.width), y: keep(area.y + area.h / 2 - h / 2, h, picture.height), w, h };
}

/** The area that covers most of a box that was chosen before the settings changed, or -1. */
export function sameSpot(areas: readonly Box[], box: Box | null): number {
  if (!box) return -1;
  let best = -1;
  let most = 0;
  areas.forEach(({ x, y, w, h }, index) => {
    const wide = Math.min(x + w, box.x + box.w) - Math.max(x, box.x);
    const tall = Math.min(y + h, box.y + box.h) - Math.max(y, box.y);
    if (wide <= 0 || tall <= 0 || wide * tall <= most) return;
    most = wide * tall;
    best = index;
  });
  return best;
}

const meets = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Where the number of a frame goes: above it, or else below or beside it, so
 * that no number lies on another one. Null when there is no room for it.
 */
export function tagSpot(frame: Box, size: Size, room: Size, taken: readonly Box[]): Box | null {
  const { x, y, w, h } = frame;
  const along = Math.min(Math.max(2, x), room.width - size.width - 2);
  const places = [
    { x: along, y: y - size.height },
    { x: along, y: y + h },
    { x: x - size.width, y },
    { x: x + w, y },
  ];
  const spots = places.map((place): Box => ({ ...place, w: size.width, h: size.height }));
  return spots.find((spot) => spot.x >= 1 && spot.y >= 1 && spot.x + spot.w <= room.width - 1 && spot.y + spot.h <= room.height - 1 && !taken.some((other) => meets(other, spot))) ?? null;
}
