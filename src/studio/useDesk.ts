"use client";
// The work on the table: what was opened, every step back and forth, and the
// copy that this browser keeps of it.
import { useCallback, useEffect, useRef, useState } from "react";
import { readCode } from "@/game/round";
import { plural, t } from "@/i18n";
import { type History, toast, useDraft, useHistory } from "@/kit";
import type { Side } from "../engine/match";
import { type Found, isImage } from "./gather";
import { collect } from "./inbox";
import { bringBack, draftName, keep, tidy } from "./keep";
import { nameIn } from "./names";
import { hold } from "./pictures";
import { example, roundWork, setWork } from "./samples";
import { type Arrival, blank, type From, isEmpty, isSet, makeId, nothing, type Pair, place, setSide, startsAnew, type Work } from "./work";

export type Desk = {
  work: History<Work>;
  /** False until it is known what this visit starts with. */
  ready: boolean;
  /** The pair on the stage, or undefined while a whole set is on the table. */
  pair: Pair | undefined;
  /** Finds a place for pictures. Those that were not opened here may start a new comparison. */
  add: (coming: readonly Found[] | Promise<readonly Found[]>, side?: Side, from?: From) => void;
  /** Opens a pair of the set, or goes back to all of them. */
  show: (id: string | null) => void;
  /** One of the examples. */
  load: (work: Work) => void;
  /** An empty table. The work before it is one step back. */
  clear: () => void;
};

const opens = () => t("PixelProof opens PNG, JPEG, WebP, AVIF, GIF, BMP and SVG.");
/** Which pair of a set this entry in the browser's history shows. */
const pairInHistory = (): string | null => (history.state as { pair?: string } | null)?.pair ?? null;

function sampleOf(name: string | null): Work | null {
  if (name === "set") return setWork();
  const code = readCode(name);
  return code ? roundWork(code) : null;
}

export function useDesk(): Desk {
  const work = useHistory<Work>(example);
  const { value, set, reset, undo } = work;
  const [ready, setReady] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const latest = useRef({ value, open: null as string | null });

  // An example that nobody has touched is not worth keeping, and it must not
  // take the place of work that is.
  const [given, setGiven] = useState<Work>(value);
  const [keptFor, setKeptFor] = useState<Work | null>(null);
  const changed = value !== given;
  useEffect(() => {
    if (ready && changed) setKeptFor(given);
  }, [ready, changed, given]);
  const worth = ready && (changed || keptFor === given) ? value : null;
  /** Puts work that was kept on the table, with its pictures. */
  const bringIn = useCallback(
    async (found: Work) => {
      await bringBack(found).catch(() => undefined);
      latest.current = { value: found, open: null };
      setGiven(found);
      reset(found);
      const open = pairInHistory();
      const known = found.pairs.some(({ id }) => id === open);
      if (open && !known) history.replaceState({}, "");
      setOpened(known ? open : null);
    },
    [reset],
  );
  const saved = useRef<Work | null>(null);
  const begun = useRef(false);
  const draft = useDraft<Work>(draftName, worth, (found) => {
    // The draft waits for the start of this visit. Whatever comes later was asked for: the version of another tab.
    if (begun.current) void bringIn(found);
    else saved.current = found;
  });
  const warned = useRef(false);
  const warn = useCallback(() => {
    if (warned.current) return;
    warned.current = true;
    toast(t("This browser has no room to keep these pictures."), { description: t("They stay open here, but they are gone when you close the page."), duration: 9000 });
  }, []);
  useEffect(() => {
    if (worth) keep(worth).catch(warn);
  }, [worth, warn]);
  useEffect(() => {
    if (draft.refused && worth) warn();
  }, [draft.refused, worth, warn]);

  const pair = isSet(value) ? value.pairs.find(({ id }) => id === opened) : value.pairs[0];
  useEffect(() => {
    latest.current = { value, open: pair?.id ?? null };
  });

  const show = useCallback((id: string | null) => {
    if (id === null) {
      // The way back is the same as with the button of the browser.
      if (pairInHistory()) history.back();
      else setOpened(null);
      return;
    }
    if (pairInHistory()) history.replaceState({ pair: id }, "");
    else history.pushState({ pair: id }, "");
    setOpened(id);
  }, []);
  useEffect(() => {
    const turn = () => setOpened(pairInHistory());
    window.addEventListener("popstate", turn);
    return () => window.removeEventListener("popstate", turn);
  }, []);

  const put = useCallback(
    (next: Work, open: string | null) => {
      latest.current = { value: next, open };
      set(next);
      if (isSet(next) && !open && pairInHistory()) history.replaceState({}, "");
      setOpened(open);
    },
    [set],
  );

  /** Pictures that arrive before the draft was read wait for it. */
  const queue = useRef<(() => void)[] | null>([]);
  const add = useCallback(
    (coming: readonly Found[] | Promise<readonly Found[]>, side?: Side, from?: From) => {
      const take = (found: readonly Found[]) => {
        const good = found.filter(({ file }) => isImage(file));
        if (!good.length) {
          toast.error(found.length ? t("None of these files is a picture.") : t("There are no pictures in that folder."), { description: opens() });
          return;
        }
        const arrivals = good.map(({ path, file }): Arrival => {
          const id = makeId();
          hold(id, file);
          return { picture: { id, name: file.name || t("Pasted picture") }, path, changedAt: file.lastModified, side };
        });
        const { value: now, open } = latest.current;
        const anew = startsAnew(now, from);
        const placed = anew ? place(nothing, null, arrivals) : place(now, open, arrivals);
        put(placed.work, placed.open);
        const others = found.length - good.length;
        const notes = [
          placed.skipped ? plural(placed.skipped, "{count} picture of a difference was left out.", "{count} pictures of differences were left out.") : "",
          others ? plural(others, "{count} file is not a picture and was left out.", "{count} files are not pictures and were left out.") : "",
        ].filter(Boolean);
        const back = { label: t("Undo"), onClick: undo };
        if (anew) toast(t("This is a new comparison. The earlier one is one step back."), { description: notes.join(" ") || undefined, action: back });
        else if (placed.what === "set" && arrivals.length === 2 && !side && !isEmpty(now)) {
          const alone = () => {
            const pair = place(nothing, null, arrivals);
            put(pair.work, pair.open);
          };
          toast(t("Both pictures went into the open set."), { description: notes.join(" ") || undefined, action: { label: t("Compare only these two"), onClick: alone } });
        } else if (notes.length) toast(notes.join(" "));
        else if (placed.what === "replaced") toast(t("{name} took the place of the picture before it.", { name: nameIn(arrivals[0].picture.name) }));
      };
      const start = () => {
        Promise.resolve(coming)
          .then(take)
          .catch(() => toast.error(t("These files could not be read."), { description: opens() }));
      };
      if (queue.current) queue.current.push(start);
      else start();
    },
    [put, undo],
  );

  const load = useCallback(
    (next: Work) => {
      setGiven(next);
      put(next, isSet(next) ? null : (next.pairs[0]?.id ?? null));
    },
    [put],
  );

  const clear = useCallback(() => {
    const next = blank();
    put(next, next.pairs[0].id);
  }, [put]);

  // What this visit starts with: the draft, and on top of it what the address asks for.
  useEffect(() => {
    if (!draft.ready) return;
    let active = true;
    const start = async () => {
      begun.current = true;
      if (saved.current) await bringIn(saved.current);
      if (!active) return;
      const address = new URL(location.href);
      const { searchParams } = address;
      const wanted = sampleOf(searchParams.get("sample"));
      const inbox = searchParams.has("inbox");
      if (inbox || searchParams.has("sample")) {
        searchParams.delete("inbox");
        searchParams.delete("sample");
        history.replaceState(history.state, "", address);
      }
      const found = inbox ? await collect().catch(() => []) : [];
      if (!active) return;
      if (wanted) load(wanted);
      setReady(true);
      const waiting = queue.current ?? [];
      queue.current = null;
      for (const go of waiting) go();
      if (found.length) add(found, undefined, "home");
      tidy().catch(() => undefined);
    };
    void start();
    return () => {
      active = false;
    };
  }, [draft.ready, bringIn, load, add]);

  return { work, ready, pair, add, show, load, clear };
}

/** Puts one picture on one side of a pair. */
export function useSide(desk: Desk): (side: Side, file: File) => void {
  const { work, pair, show } = desk;
  return (side, file) => {
    if (!isImage(file)) {
      toast.error(t("{name} is not a picture.", { name: nameIn(file.name) }), { description: opens() });
      return;
    }
    const id = makeId();
    hold(id, file);
    const next = setSide(work.value, pair?.id ?? null, side, { id, name: file.name });
    work.set(next.work);
    if (isSet(next.work)) show(next.open);
  };
}
