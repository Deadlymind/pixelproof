// The eye that looks at the picture. Its place changes many times a second, so
// it lives outside of React: whoever wants to follow it subscribes.
import type { Box } from "../engine/diff";
import type { Size } from "../engine/frame";
import { between, type Camera, fit, hold, lookAt, type Point, step, zoomAt } from "./camera";

const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export class Eye {
  camera: Camera = { zoom: 1, x: 0, y: 0 };
  picture: Size = { width: 1, height: 1 };
  room: Size = { width: 1, height: 1 };
  /** Shows the whole picture until somebody zooms or moves, also when the window changes. */
  whole = true;
  private readonly followers = new Set<() => void>();
  private flight = 0;
  /** Where a flight is going. It is worked out again when the window changes on the way. */
  private goal: (() => Camera) | null = null;

  readonly subscribe = (follow: () => void): (() => void) => {
    this.followers.add(follow);
    return () => {
      this.followers.delete(follow);
    };
  };

  private put(camera: Camera): void {
    this.camera = camera;
    for (const follow of this.followers) follow();
  }

  private stop(): void {
    cancelAnimationFrame(this.flight);
    this.goal = null;
  }

  /** Tells the eye how large the window or the picture has become. */
  measure(change: { picture?: Size; room?: Size }): void {
    const { picture, room } = this;
    const next = { picture: change.picture ?? picture, room: change.room ?? room };
    const same = (a: Size, b: Size) => a.width === b.width && a.height === b.height;
    if (same(next.picture, picture) && same(next.room, room)) return;
    const goal = same(next.picture, picture) ? this.goal : null;
    this.stop();
    if (!same(next.picture, picture)) this.whole = true;
    // What was in the middle of the window stays there.
    const { zoom, x, y } = this.camera;
    const moved = { zoom, x: x + (next.room.width - room.width) / 2, y: y + (next.room.height - room.height) / 2 };
    this.picture = next.picture;
    this.room = next.room;
    this.put(this.whole && !goal ? fit(this.picture, this.room) : hold(moved, this.picture, this.room));
    if (goal) this.fly(goal);
  }

  private fly(goal: () => Camera, time = 260): void {
    this.stop();
    const from = this.camera;
    const to = goal();
    if (calm() || (Math.abs(to.zoom - from.zoom) < 1e-4 && Math.hypot(to.x - from.x, to.y - from.y) < 1)) {
      this.put(to);
      return;
    }
    this.goal = goal;
    const start = performance.now();
    const turn = (now: number) => {
      const part = Math.min(1, Math.max(0, (now - start) / time));
      if (part === 1) {
        this.goal = null;
        this.put(to);
        return;
      }
      this.put(between(from, to, 1 - (1 - part) ** 3, this.room));
      this.flight = requestAnimationFrame(turn);
    };
    this.flight = requestAnimationFrame(turn);
  }

  fit(): void {
    this.whole = true;
    this.fly(() => fit(this.picture, this.room));
  }

  /** Goes to one area. */
  look(box: Box): void {
    const to = () => lookAt(box, this.picture, this.room);
    this.whole = to().zoom === fit(this.picture, this.room).zoom;
    this.fly(to);
  }

  /** Zooms around a point of the window, by default its middle. */
  zoom(to: number, at: Point = { x: this.room.width / 2, y: this.room.height / 2 }, smooth = false): void {
    this.whole = false;
    const from = this.camera;
    const next = () => zoomAt(from, to, at, this.picture, this.room);
    if (smooth) this.fly(next, 160);
    else {
      this.stop();
      this.put(next());
    }
  }

  /** One step closer or further away. */
  step(direction: 1 | -1): void {
    this.zoom(step(this.camera.zoom, direction), undefined, true);
  }

  /** Moves the picture by this much. False when it cannot go any further that way. */
  move(x: number, y: number): boolean {
    this.stop();
    const { camera } = this;
    const next = hold({ zoom: camera.zoom, x: camera.x + x, y: camera.y + y }, this.picture, this.room);
    if (Math.abs(next.x - camera.x) < 0.5 && Math.abs(next.y - camera.y) < 0.5) return false;
    this.whole = false;
    this.put(next);
    return true;
  }

  /** Whether a part of the picture is outside of the window. */
  get larger(): boolean {
    const { camera, picture, room } = this;
    return picture.width * camera.zoom > room.width || picture.height * camera.zoom > room.height;
  }
}
