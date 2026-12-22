// Draws two pictures of the same size in one of the views.
import type { Size } from "../engine/frame";

export const views = ["split", "blend", "overlay", "difference", "mask"] as const;
export type View = (typeof views)[number];
/** The views that show what the comparison found, and not only the two pictures. */
export type Found = Extract<View, "overlay" | "difference" | "mask">;
export const isFound = (view: View): view is Found => view === "overlay" || view === "difference" || view === "mask";

/** The words for a view. All of them are looked up in the dictionary where they are shown. */
export const viewNames: Record<View, string> = { split: "Split", blend: "Blend", overlay: "Overlay", difference: "Difference", mask: "Mask" };
export const viewNotes: Record<View, string> = {
  split: "The earlier picture lies left of the edge, the later one right of it. Drag the edge across.",
  blend: "The later picture lies on the earlier one. Fade it in, and only what changed moves.",
  overlay: "What is grey is equally dark in both. Cyan was darker before, magenta is darker now, violet only has another colour.",
  difference: "What changed turns magenta. Soft edges that do not count are pale blue, and the rest steps back.",
  mask: "White where something changed, black everywhere else.",
};

export type Layers = {
  a: CanvasImageSource;
  b: CanvasImageSource;
  /** What the engine painted for this view. */
  painted: CanvasImageSource | null;
  /** How large they are drawn: in pixels of the files, which may be more than the copies have. */
  width: number;
  height: number;
};

/** `share` runs from 0 to 1: where the edge is in Split, how much of the later picture shows in Blend. */
export function drawView(c: CanvasRenderingContext2D, view: View, { a, b, painted, width, height }: Layers, share: number): void {
  if (isFound(view)) {
    if (painted) c.drawImage(painted, 0, 0, width, height);
    return;
  }
  c.drawImage(a, 0, 0, width, height);
  c.save();
  if (view === "split") {
    const edge = Math.round(width * share);
    c.beginPath();
    c.rect(edge, 0, width - edge, height);
    c.clip();
  } else c.globalAlpha = share;
  c.drawImage(b, 0, 0, width, height);
  c.restore();
}

/** A canvas with these pixels on it. */
export function canvasOf(pixels: Uint8ClampedArray<ArrayBuffer>, { width, height }: Size): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")?.putImageData(new ImageData(pixels, width, height), 0, 0);
  return canvas;
}
