"use client";
// Keeps the opened pictures in this browser, beside the draft that names them.
import { readKey } from "@/kit";
import { asideOf } from "@/kit/keep";
import { removeKeys, writeKeys } from "@/kit/store";
import { fileOf, hold } from "./pictures";
import { picturesOf, type Work } from "./work";

export const draftName = "editor";
const listName = "pictures";
const keyOf = (id: string): string => `picture:${id}`;
/** Set while anything but the example is on the table, so that the page does not show the example first. */
const flag = "pixelproof.work";

/** The ids of all pictures that are stored. Read anew each time: another tab may have changed the list. */
const stored = async (): Promise<Set<string>> => new Set((await readKey<string[]>(listName)) ?? []);
let queue: Promise<unknown> = Promise.resolve();
/** One thing at a time, in the order it was asked for, and with several tabs one tab at a time. */
const next = (task: () => Promise<void>): Promise<void> => {
  const run = queue.then(async () => {
    if ("locks" in navigator) await navigator.locks.request("pixelproof.pictures", task);
    else await task();
  });
  queue = run.catch(() => undefined);
  return run;
};

/** Whether this is more than the example. */
const isOwn = (work: Work): boolean => !(work.sample && work.pairs[0]?.a?.scene?.startsWith("example/"));
function remember(on: boolean): void {
  try {
    if (on) localStorage.setItem(flag, "1");
    else localStorage.removeItem(flag);
  } catch {
    // Without storage there is nothing to remember either.
  }
}

let latest: Work | null = null;
/** Stores the pictures of this work that are not stored yet. Fails when the browser has no room. */
export function keep(work: Work): Promise<void> {
  latest = work;
  return next(async () => {
    // While a slider moves, only its last step counts.
    if (work !== latest) return;
    const list = await stored();
    for (const { id, scene } of picturesOf(work)) {
      const file = fileOf(id);
      if (scene || !file || list.has(id)) continue;
      list.add(id);
      await writeKeys([
        [keyOf(id), file],
        [listName, [...list]],
      ]);
    }
    remember(isOwn(work));
  });
}

/** Brings the pictures of a stored work back. It only reads, so it need not wait for its turn. */
export async function bringBack(work: Work): Promise<void> {
  remember(isOwn(work));
  for (const { id, scene } of picturesOf(work)) {
    const file = scene || fileOf(id) ? null : await readKey<Blob>(keyOf(id));
    if (file instanceof Blob) hold(id, file);
  }
}

/** Opened within the last minute, says the time at the start of its id. */
const isNew = (id: string): boolean => Date.now() - Number.parseInt(id, 36) < 60_000;

/**
 * Throws away the pictures that nothing refers to any more, neither the draft
 * nor the version of another tab beside it. New ones stay: their tab may not
 * have written its draft yet.
 */
export const tidy = (): Promise<void> =>
  next(async () => {
    const list = await stored();
    const drafts = await Promise.all([draftName, asideOf(draftName)].map((name) => readKey<{ value: Work }>(name)));
    const wanted = new Set(drafts.flatMap((draft) => (draft ? picturesOf(draft.value) : [])).map(({ id }) => id));
    const left = [...list].filter((id) => !wanted.has(id) && !isNew(id));
    if (!left.length) return;
    for (const id of left) list.delete(id);
    await writeKeys([[listName, [...list]]]);
    await removeKeys(left.map(keyOf));
  });

/** Everything this app has stored on the device, except for the language and the colours. */
export const forgetAll = (): Promise<void> =>
  next(async () => {
    await removeKeys([...[...(await stored())].map(keyOf), listName, draftName, asideOf(draftName), "inbox"]);
    remember(false);
  });

/** Whether anything is stored, and how much of it is pictures. */
export async function kept(): Promise<{ pictures: number; bytes: number; draft: boolean }> {
  const list = [...(await stored())];
  const files = await Promise.all(list.map((id) => readKey<Blob>(keyOf(id))));
  return { pictures: list.length, bytes: files.reduce((sum, file) => sum + (file?.size ?? 0), 0), draft: (await readKey(draftName)) !== undefined };
}
