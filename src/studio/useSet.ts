"use client";
// Compares every pair of a set, a few at a time, and remembers the results
// until something that they depend on changes.
import { useEffect, useRef, useState } from "react";
import { Engine } from "../engine/client";
import { inside } from "../engine/diff";
import { onCopy } from "../engine/ruler";
import { type Proved, prove, release } from "./prove";
import { messageOf } from "./told";
import type { Judged } from "./truth";
import { isWhole, type Pair, type Work } from "./work";

export type Outcome =
  | (Judged & {
      state: "done";
      /** Address of a small picture of the difference. */
      thumb: string;
    })
  | { state: "broken"; text: string };
type Entry = { key: string; outcome: Outcome };

const keyOf = (pair: Pair, { settings }: Work, language: string): string => JSON.stringify([pair.a?.id, pair.b?.id, pair.align, pair.zones.map(({ box }) => box), settings, pair.a?.scene || pair.b?.scene ? language : ""]);
export const ratio = 640 / 460;

/** A small picture of what changed. Of a very tall page it shows the part with the largest area. */
async function thumbOf({ painted, composed, result }: Proved): Promise<string> {
  const { width, height, scale: small } = composed.ruler;
  const largest = result.areas.reduce((best, area) => (area.pixels > (best?.pixels ?? 0) ? area : best), result.areas[0]);
  const tall = Math.min(height, Math.round(width / ratio));
  const wide = Math.min(width, Math.round(height * ratio));
  const middle = largest ? { x: largest.x + largest.w / 2, y: largest.y + largest.h / 2 } : { x: width / 2, y: tall / 2 };
  const crop = onCopy(inside({ x: Math.min(width - wide, Math.max(0, middle.x - wide / 2)), y: Math.min(height - tall, Math.max(0, middle.y - tall / 2)), w: wide, h: tall }, width, height) ?? { x: 0, y: 0, w: width, h: height }, small);
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = Math.round(480 / ratio);
  const c = canvas.getContext("2d", { alpha: false });
  if (!c) return "";
  const scale = Math.min(canvas.width / crop.w, canvas.height / crop.h);
  c.fillStyle = "#ffffff";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.imageSmoothingQuality = "high";
  c.drawImage(result.changed && painted ? painted : composed.b, crop.x, crop.y, crop.w, crop.h, (canvas.width - crop.w * scale) / 2, (canvas.height - crop.h * scale) / 2, crop.w * scale, crop.h * scale);
  const blob = await new Promise<Blob | null>((give) => canvas.toBlob(give, "image/webp", 0.86));
  return blob ? URL.createObjectURL(blob) : "";
}

export type Outcomes = {
  /** Results by pair. Old ones stay until the new ones are in. */
  of: ReadonlyMap<string, Outcome>;
  done: number;
  all: number;
};

export function useSet(work: Work, active: boolean, language: string): Outcomes {
  const entries = useRef(new Map<string, Entry>());
  const engines = useRef<Engine[]>([]);
  /** Settled once the previous run has put its engines down. */
  const idle = useRef<Promise<unknown>>(Promise.resolve());
  const [of, setOf] = useState<ReadonlyMap<string, Outcome>>(new Map());
  const [done, setDone] = useState(0);
  const pairs = work.pairs.filter(isWhole);

  useEffect(
    () => () => {
      for (const engine of engines.current) engine.close();
      engines.current = [];
      for (const { outcome } of entries.current.values()) if (outcome.state === "done") URL.revokeObjectURL(outcome.thumb);
      entries.current.clear();
    },
    [],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: the pairs are a part of the work
  useEffect(() => {
    if (!active) return;
    let running = true;
    const known = entries.current;
    const put = (id: string, entry: Entry) => {
      const old = known.get(id)?.outcome;
      if (old?.state === "done") setTimeout(() => URL.revokeObjectURL(old.thumb), 1000);
      known.set(id, entry);
    };
    const fresh = (pair: Pair) => known.get(pair.id)?.key === keyOf(pair, work, language);
    const tell = () => {
      if (!running) return;
      setOf(new Map([...known].map(([id, { outcome }]) => [id, outcome])));
      setDone(pairs.filter(fresh).length);
    };
    const waiting = pairs.filter((pair) => !fresh(pair));
    tell();
    let frame = 0;
    const soon = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(tell);
    };
    const worker = async (engine: Engine) => {
      for (;;) {
        const pair = running ? waiting.shift() : undefined;
        if (!pair) return;
        const key = keyOf(pair, work, language);
        try {
          const proved = await prove(engine, pair, work.settings, "difference");
          const thumb = await thumbOf(proved).finally(() => release(proved.composed));
          const { result, full, beyond } = proved;
          const { frame, ruler, sizes, align, lined } = proved.composed;
          if (running) put(pair.id, { key, outcome: { state: "done", result, composed: { frame, ruler, sizes, align, lined }, full, beyond, thumb } });
          else URL.revokeObjectURL(thumb);
        } catch (error) {
          if (running) put(pair.id, { key, outcome: { state: "broken", text: messageOf(error) } });
        }
        soon();
      }
    };
    // A slider that is still moving should not start the whole set again and again.
    const timer = setTimeout(() => {
      idle.current = idle.current.then(() => {
        const wanted = running ? Math.min(waiting.length, 3, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)) : 0;
        while (engines.current.length < wanted) engines.current.push(new Engine());
        return Promise.all(engines.current.slice(0, wanted).map(worker));
      });
    }, 120);
    return () => {
      running = false;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [work, active, language]);

  return { of, done, all: pairs.length };
}
