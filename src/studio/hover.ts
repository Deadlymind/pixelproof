import type { Point } from "./camera";

/**
 * The pixel under the pointer. It changes with every move, so it lives outside
 * of React: only what shows its figures is drawn again, not the whole pair.
 */
export class Hover {
  spot: Point | null = null;
  private readonly followers = new Set<() => void>();

  readonly subscribe = (follow: () => void): (() => void) => {
    this.followers.add(follow);
    return () => {
      this.followers.delete(follow);
    };
  };

  readonly put = (spot: Point | null): void => {
    if (spot?.x === this.spot?.x && spot?.y === this.spot?.y) return;
    this.spot = spot;
    for (const follow of this.followers) follow();
  };
}
