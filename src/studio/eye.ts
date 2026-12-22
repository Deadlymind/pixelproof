// The eye that looks at the picture. Its place changes many times a second, so
// it lives outside of React: whoever wants to follow it subscribes.
import type { Box } from "../engine/diff";
import type { Size } from "../engine/frame";
import { between, type Camera, fit, hold, lookAt, type Point, step, zoomAt } from "./camera";

const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export class Eye {
  camera: Camera = { zoom: 1, x: 0, y: 0 };
  /** Where the flight ends, or where the eye is. Keys start from here, so that quick presses all count. */
  private goal: Camera = this.camera;
  picture: Size = { width: 1, height: 1 };
  room: Size = { width: 1, height: 1 };
  private readonly followers = new Set<() => void>();
  private flight = 0;
  private flying = false;
  private readonly all = () => fit(this.picture, this.room);
  /** What is looked at, the whole picture or one area. It stays in sight when the window changes, until somebody zooms or moves. */
  private aim: (() => Camera) | null = this.all;

  readonly subscribe = (follow: () => void): (() => void) => {
    this.followers.add(follow);
    return () => {
      this.followers.delete(follow);
    };
  };

  private put(camera: Camera): void {
    this.camera = camera;
    if (!this.flying) this.goal = camera;
    for (const follow of this.followers) follow();
  }

  private stop(): void {
    cancelAnimationFrame(this.flight);
    this.flying = false;
    this.goal = this.camera;
  }

  /** Tells the eye how large the window or the picture has become. */
  measure(change: { picture?: Size; room?: Size }): void {
    const { picture, room } = this;
    const next = { picture: change.picture ?? picture, room: change.room ?? room };
    const same = (a: Size, b: Size) => a.width === b.width && a.height === b.height;
    if (same(next.picture, picture) && same(next.room, room)) return;
    const fresh = !same(next.picture, picture);
    const { flying } = this;
    // What was in the middle of the window stays there.
    const { zoom, x, y } = this.goal;
    this.stop();
    const moved = { zoom, x: x + (next.room.width - room.width) / 2, y: y + (next.room.height - room.height) / 2 };
    this.picture = next.picture;
    this.room = next.room;
    if (fresh) this.aim = this.all;
    if (!this.aim) this.put(hold(moved, this.picture, this.room));
    else if (flying && !fresh) this.fly(this.aim());
    else this.put(this.aim());
  }

  private fly(to: Camera, time = 260): void {
    this.stop();
    const from = this.camera;
    if (calm() || (Math.abs(to.zoom - from.zoom) < 1e-4 && Math.hypot(to.x - from.x, to.y - from.y) < 1)) {
      this.put(to);
      return;
    }
    this.flying = true;
    this.goal = to;
    const start = performance.now();
    const turn = (now: number) => {
      const part = Math.min(1, Math.max(0, (now - start) / time));
      if (part === 1) {
        this.flying = false;
        this.put(to);
        return;
      }
      this.put(between(from, to, 1 - (1 - part) ** 3, this.room));
      this.flight = requestAnimationFrame(turn);
    };
    this.flight = requestAnimationFrame(turn);
  }

  fit(): void {
    this.aim = this.all;
    this.fly(this.aim());
  }

  /** Goes to one area. */
  look(box: Box): void {
    this.aim = () => lookAt(box, this.picture, this.room);
    this.fly(this.aim());
  }

  /** Zooms around a point of the window, by default its middle. */
  zoom(to: number, at: Point = { x: this.room.width / 2, y: this.room.height / 2 }, smooth = false): void {
    this.aim = null;
    const next = zoomAt(smooth ? this.goal : this.camera, to, at, this.picture, this.room);
    if (smooth) this.fly(next, 160);
    else {
      this.stop();
      this.put(next);
    }
  }

  /** One step closer or further away. */
  step(direction: 1 | -1): void {
    this.zoom(step(this.goal.zoom, direction), undefined, true);
  }

  /** Moves the picture by this much. False when it cannot go any further that way. */
  move(x: number, y: number, smooth = false): boolean {
    // Whoever takes hold of a picture in flight stops it where it is.
    if (!smooth) this.stop();
    const { goal } = this;
    const next = hold({ zoom: goal.zoom, x: goal.x + x, y: goal.y + y }, this.picture, this.room);
    if (Math.abs(next.x - goal.x) < 0.5 && Math.abs(next.y - goal.y) < 0.5) return false;
    this.aim = null;
    if (smooth) this.fly(next, 120);
    else this.put(next);
    return true;
  }

  /** Whether a part of the picture is outside of the window. */
  get larger(): boolean {
    const { goal, picture, room } = this;
    return picture.width * goal.zoom > room.width || picture.height * goal.zoom > room.height;
  }
}
