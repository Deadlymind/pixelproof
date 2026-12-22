"use client";
// Keeps the opened pictures in this browser, beside the draft that names them.
import { readKey, removeKey, writeKey } from "@/kit";
import { fileOf, hold } from "./pictures";
import { picturesOf, type Work } from "./work";

export const draftName = "editor";
const listName = "pictures";
const keyOf = (id: string): string => `picture:${id}`;
/** Set while anything but the example is on the table, so that the page does not show the example first. */
const flag = "pixelproof.work";

let known: Set<string> | null = null;
let queue: Promise<unknown> = Promise.resolve();
const stored = async (): Promise<Set<string>> => {
  known ??= new Set((await readKey<string[]>(listName)) ?? []);
  return known;
};
/** One thing at a time, in the order it was asked for. */
const next = <T>(task: () => Promise<T>): Promise<T> => {
  const run = queue.then(task);
  queue = run.catch(() => undefined);
  return run;
};

function remember(on: boolean): void {
  try {
    if (on) localStorage.setItem(flag, "1");
    else localStorage.removeItem(flag);
  } catch {
    // Without storage there is nothing to remember either.
  }
}

/** Stores the pictures of this work that are not stored yet. Fails when the browser has no room. */
export const keep = (work: Work): Promise<void> =>
  next(async () => {
    const list = await stored();
    for (const { id, scene } of picturesOf(work)) {
      const file = fileOf(id);
      if (scene || !file || list.has(id)) continue;
      await writeKey(keyOf(id), file);
      list.add(id);
      await writeKey(listName, [...list]);
    }
    remember(!(work.sample && work.pairs[0]?.a?.scene?.startsWith("example/")));
  });

/** Brings the pictures of a stored work back and throws away those that nothing refers to any more. */
export const bringBack = (work: Work): Promise<void> =>
  next(async () => {
    const list = await stored();
    const wanted = new Set(picturesOf(work).flatMap(({ id, scene }) => (scene ? [] : [id])));
    for (const id of wanted) {
      const file = await readKey<Blob>(keyOf(id));
      if (file instanceof Blob) hold(id, file);
    }
    const left = [...list].filter((id) => !wanted.has(id));
    if (!left.length) return;
    for (const id of left) {
      await removeKey(keyOf(id));
      list.delete(id);
    }
    await writeKey(listName, [...list]);
  });

/** Everything this app has stored on the device, except for the language and the colours. */
export const forgetAll = (): Promise<void> =>
  next(async () => {
    for (const id of await stored()) await removeKey(keyOf(id));
    known = new Set();
    await removeKey(listName);
    await removeKey(draftName);
    await removeKey("inbox");
    remember(false);
  });

/** Whether anything is stored, and how much of it is pictures. */
export async function kept(): Promise<{ pictures: number; bytes: number; draft: boolean }> {
  const list = [...(await stored())];
  const files = await Promise.all(list.map((id) => readKey<Blob>(keyOf(id))));
  return { pictures: list.length, bytes: files.reduce((sum, file) => sum + (file?.size ?? 0), 0), draft: (await readKey(draftName)) !== undefined };
}
