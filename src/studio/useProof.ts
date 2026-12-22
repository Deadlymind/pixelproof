"use client";
// Opens a pair, lays it out and has it compared. Every step runs again only
// when something that it depends on has changed.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Hint, Probe } from "../engine/bench";
import { Engine } from "../engine/client";
import type { Result } from "../engine/compare";
import type { Side } from "../engine/match";
import type { Band } from "../engine/rows";
import type { Composed } from "./compose";
import { open, type Opened } from "./pictures";
import { type Laid, layOut, linesOf, optionsOf, release } from "./prove";
import { messageOf } from "./told";
import { canvasOf, type Found, isFound, type View } from "./views";
import type { Pair, Settings } from "./work";

export type Shown = {
  composed: Composed;
  result: Result;
  /** What the engine painted, and for which view. */
  painted: { view: Found; canvas: HTMLCanvasElement } | null;
};
/** A side that could not be opened, or, without a side, a comparison that the browser gave up. */
export type Trouble = { side: Side | null; text: string };
export type Half = { side: Side; picture: Opened };

/** Gives everything back that is in none of these places any more, a moment later, when nothing draws it. */
function useGivenBack<T>(used: readonly (T | null | undefined)[], giveBack: (old: T) => void): void {
  const held = useRef(new Set<T>());
  useEffect(() => {
    for (const one of used) if (one) held.current.add(one);
    for (const one of held.current) {
      if (used.includes(one)) continue;
      held.current.delete(one);
      setTimeout(() => giveBack(one), 1000);
    }
  });
}

type Sources = { key: string; a: Opened | null; b: Opened | null };
const closeBoth = ({ a, b }: Sources) => {
  a?.close();
  b?.close();
};

type Proof = {
  shown: Shown | null;
  half: Half | null;
  trouble: Trouble | null;
  /** Compares once more after the browser gave up. */
  retry: () => void;
  /** A shift, or rows that were added, that nobody has answered yet. */
  hint: Hint | null;
  busy: boolean;
  probe: (x: number, y: number) => Promise<Probe | null>;
  /** How the rows of both pictures line up, or would. */
  bands: () => Promise<readonly Band[]>;
  /** Whether the pictures would fit better in another place, asked again. */
  find: () => Promise<Hint>;
  /** What is on screen, painted for another view. */
  paint: (view: Found) => Promise<Shown | null>;
};

export function useProof(pair: Pair | undefined, settings: Settings, view: View, language: string): Proof {
  const [engine, setEngine] = useState<Engine | null>(null);
  const [sources, setSources] = useState<Sources | null>(null);
  const [laid, setLaid] = useState<(Laid & { key: string }) | null>(null);
  const [shown, setShown] = useState<Shown | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [hint, setHint] = useState<Hint | null>(null);
  const [attempt, setAttempt] = useState(0);
  useGivenBack([sources], closeBoth);
  // While a slider moves, some pictures are laid out and never shown.
  useGivenBack([laid?.composed, shown?.composed], release);

  useEffect(() => {
    const made = new Engine();
    setEngine(made);
    return () => made.close();
  }, []);

  const { a = null, b = null } = pair ?? {};
  // A built-in screen has words on it, so it is drawn again for another language.
  const key = [pair?.id, a?.id, b?.id, a?.scene || b?.scene ? language : ""].join(" ");
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key stands for both pictures
  useEffect(() => {
    let active = true;
    setTrouble(null);
    setHint(null);
    const read = async (side: Side) => {
      const picture = side === "a" ? a : b;
      if (!picture) return null;
      try {
        return await open(picture);
      } catch (error) {
        if (active) setTrouble({ side, text: messageOf(error) });
        return null;
      }
    };
    void Promise.all([read("a"), read("b")]).then(([one, two]) => {
      const found = { key, a: one, b: two };
      if (active) setSources(found);
      else closeBoth(found);
    });
    return () => {
      active = false;
    };
  }, [key]);

  const align = pair?.align;
  const { background } = settings;
  // biome-ignore lint/correctness/useExhaustiveDependencies: another attempt is the same once more
  useEffect(() => {
    if (!engine || !sources || !align) return;
    if (!sources.a || !sources.b) {
      setLaid(null);
      return;
    }
    let active = true;
    layOut(engine, sources.a, sources.b, align, background, () => active)
      .then((found) => {
        if (!found) return;
        if (active) setLaid({ ...found, key: sources.key });
        else release(found.composed);
      })
      .catch((error) => {
        if (active) setTrouble({ side: null, text: messageOf(error) });
      });
    return () => {
      active = false;
    };
  }, [engine, sources, align, background, attempt]);

  const zones = pair?.zones;
  const { tolerance, measure, ignoreSoft, join } = settings;
  const look = isFound(view) ? view : null;
  useEffect(() => {
    if (!engine || !laid || !zones) {
      setShown(null);
      return;
    }
    // Another pair is already on its way to the engine and will ask for itself.
    const outdated = () => engine.turn !== laid.turn;
    if (outdated()) return;
    let active = true;
    engine
      .compare(optionsOf({ tolerance, measure, ignoreSoft, join, background: "white" }, zones, laid.composed), look)
      .then((answer) => {
        if (!active || !answer || outdated()) return;
        const { result, picture } = answer;
        setTrouble(null);
        setShown({ composed: laid.composed, result, painted: look && picture ? { view: look, canvas: canvasOf(picture, result.width, result.height) } : null });
      })
      .catch((error) => {
        if (active) setTrouble({ side: null, text: messageOf(error) });
      });
    return () => {
      active = false;
    };
  }, [engine, laid, zones, tolerance, measure, ignoreSoft, join, look]);

  // Whether the pictures would fit better in another place. Asked once, and not again after an answer.
  const asked = Boolean(align && !align.rows && !align.x && !align.y && align.anchor === "start" && !pair?.settled);
  useEffect(() => {
    setHint(null);
    if (!engine || !laid || !asked) return;
    let active = true;
    const { rows } = laid.composed;
    engine
      .hint(rows.a, rows.b)
      .then((found) => {
        if (active && (found.shift || found.lining)) setHint(found);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [engine, laid, asked]);

  const retry = useCallback(() => {
    setTrouble(null);
    setAttempt((count) => count + 1);
  }, []);
  const probe = useCallback((x: number, y: number) => (engine ? engine.probe(x, y, measure).catch(() => null) : Promise.resolve(null)), [engine, measure]);
  const bands = useCallback(async () => {
    if (laid?.bands) return laid.bands;
    if (!sources?.a || !sources.b) return [];
    const spare = new Engine();
    try {
      return (await linesOf(spare, sources.a, sources.b, background)) ?? [];
    } finally {
      spare.close();
    }
  }, [laid, sources, background]);
  const find = useCallback(async (): Promise<Hint> => {
    if (!engine || !laid) return { shift: null, lining: null };
    const { rows } = laid.composed;
    return engine.hint(rows.a, rows.b);
  }, [engine, laid]);
  const paint = useCallback(
    async (wanted: Found): Promise<Shown | null> => {
      if (!engine || !shown || shown.painted?.view === wanted) return shown;
      const { picture } = await engine.paint(wanted);
      const { width, height } = shown.result;
      if (picture.length !== width * height * 4) return null;
      return { ...shown, painted: { view: wanted, canvas: canvasOf(picture, width, height) } };
    },
    [engine, shown],
  );

  const ready = sources?.key === key;
  const picture = ready && !(sources.a && sources.b) ? (sources.a ?? sources.b) : null;
  return {
    shown: sources && !(sources.a && sources.b) ? null : shown,
    half: picture && sources ? { side: sources.a ? "a" : "b", picture } : null,
    trouble,
    retry,
    hint: shown?.result.changed ? hint : null,
    busy: Boolean(pair) && !trouble && (!ready || (Boolean(sources.a && sources.b) && (laid?.key !== key || shown?.composed !== laid.composed))),
    probe,
    bands,
    find,
    paint,
  };
}
