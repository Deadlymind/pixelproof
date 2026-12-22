// The pixels behind the pictures of the workspace: files that were opened, and
// screens of the invented app, which are drawn again whenever they are needed.
import { readCode, roundOf } from "@/game/round";
import { t } from "@/i18n";
import { drawScene, drawWall, exampleChanges, lettering, scenes } from "@/scenes";
import type { Size } from "../engine/frame";
import { type Beyond, beyondIn } from "./beyond";
import { Told } from "./told";
import type { Picture } from "./work";

const files = new Map<string, Blob>();
export const hold = (id: string, file: Blob): void => {
  files.set(id, file);
};
export const fileOf = (id: string): Blob | undefined => files.get(id);

export type Opened = Size & {
  source: CanvasImageSource;
  /** Where the picture came from. A built-in one has no file. */
  file?: Blob;
  /** What else is in that file and cannot be compared here. */
  beyond: readonly Beyond[];
  /** Gives the memory back. The picture must not be drawn after that. */
  close: () => void;
};

async function drawBuiltIn(scene: string): Promise<HTMLCanvasElement> {
  const [kind, which, side] = scene.split("/");
  const canvas = document.createElement("canvas");
  const after = side === "b";
  if (kind === "wall") drawWall(canvas, Number(which), after);
  else {
    const family = await lettering();
    const code = readCode(which);
    const round = kind === "round" && code ? roundOf(code) : null;
    const changes = round ? round.changes.map(({ id }) => id) : exampleChanges;
    drawScene(canvas, round?.screen ?? scenes[0], after ? changes : [], family, 2);
  }
  return canvas;
}

/** For everything that createImageBitmap refuses, such as SVG. */
async function openAsElement(file: Blob): Promise<Omit<Opened, "beyond">> {
  const address = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = address;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height) throw new Error("The picture has no size.");
    return { source: image, width, height, close: () => undefined };
  } finally {
    URL.revokeObjectURL(address);
  }
}

/** Reads a picture. The error is a sentence for the person who opened it. */
export async function open(picture: Picture): Promise<Opened> {
  if (picture.scene) {
    const canvas = await drawBuiltIn(picture.scene);
    return { source: canvas, width: canvas.width, height: canvas.height, beyond: [], close: () => undefined };
  }
  const file = files.get(picture.id);
  if (!file) throw new Told(t("This picture is no longer stored in this browser. Open it again."));
  if (!file.size) throw new Told(t("This file is empty."));
  const beyond = await beyondIn(file).catch(() => []);
  try {
    const bitmap = await createImageBitmap(file);
    return { source: bitmap, width: bitmap.width, height: bitmap.height, file, beyond, close: () => bitmap.close() };
  } catch {
    try {
      return { ...(await openAsElement(file)), file, beyond };
    } catch {
      throw new Told(t("This browser cannot read the file. Save it as PNG, JPEG or WebP and open it again."));
    }
  }
}
