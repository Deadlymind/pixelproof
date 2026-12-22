import { describe, expect, it } from "vitest";
import { Hover } from "./hover";

describe("the pixel under the pointer", () => {
  it("tells its followers only when it is another one", () => {
    const hover = new Hover();
    let told = 0;
    const leave = hover.subscribe(() => {
      told += 1;
    });
    hover.put({ x: 3, y: 4 });
    const { spot } = hover;
    hover.put({ x: 3, y: 4 });
    expect(told).toBe(1);
    // The same object again, so that nothing is drawn twice.
    expect(hover.spot).toBe(spot);
    hover.put({ x: 3, y: 5 });
    expect(told).toBe(2);
    hover.put(null);
    hover.put(null);
    expect(told).toBe(3);
    expect(hover.spot).toBeNull();
    leave();
    hover.put({ x: 1, y: 1 });
    expect(told).toBe(3);
  });
});
