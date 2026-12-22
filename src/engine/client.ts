// Talks to the worker, one question at a time. Where there is no worker to be
// had, the page does the work itself.
import { type Answer, type Answers, type Ask, Bench, cargo, type Frames, type Hint, type Probe } from "./bench";
import type { CompareOptions } from "./compare";
import type { Measure } from "./diff";
import type { Look } from "./paint";
import type { Lining } from "./rows";

type Reply = { id: number; answer?: Answer; error?: string };
type Waiting = { give: (answer: Answer) => void; refuse: (error: Error) => void };

export class Engine {
  private worker: Worker | null = null;
  private bench: Bench | null = null;
  private readonly waiting = new Map<number, Waiting>();
  /** Settled once it is certain who does the work. Pixels that are handed to a worker that never starts are lost. */
  private readonly started: Promise<void>;
  private count = 0;
  private queued: { options: CompareOptions; look: Look | null; give: (found: Answers["compare"] | null) => void; refuse: (error: unknown) => void } | null = null;
  private busy = false;
  /** Counts the pairs that were handed over, to tell whether an answer still belongs to the newest one. */
  turn = 0;

  constructor() {
    this.started = new Promise((go) => {
      const onThePage = () => {
        this.worker?.terminate();
        this.worker = null;
        this.bench = new Bench();
        for (const waiting of this.waiting.values()) waiting.refuse(new Error("The comparison stopped."));
        this.waiting.clear();
        go();
      };
      try {
        this.worker = new Worker(new URL("./worker.ts", import.meta.url));
      } catch {
        onThePage();
        return;
      }
      this.worker.onmessage = ({ data }: MessageEvent<Reply>) => {
        if (!data.id) {
          go();
          return;
        }
        const waiting = this.waiting.get(data.id);
        this.waiting.delete(data.id);
        if (data.error === undefined) waiting?.give(data.answer ?? null);
        else waiting?.refuse(new Error(data.error));
      };
      // The script did not load, or the worker has died.
      this.worker.onerror = (event) => {
        event.preventDefault();
        onThePage();
      };
    });
  }

  private async ask<Kind extends Ask["kind"]>(ask: Extract<Ask, { kind: Kind }>): Promise<Answers[Kind]> {
    await this.started;
    const { worker, bench } = this;
    if (bench) return bench.answer(ask) as Answers[Kind];
    if (!worker) throw new Error("The comparison was closed.");
    this.count += 1;
    const id = this.count;
    return new Promise((give, refuse) => {
      this.waiting.set(id, { give: give as (answer: Answer) => void, refuse });
      worker.postMessage({ id, ask }, cargo(ask));
    });
  }

  /** Hands the pixels over. They belong to the worker from here on. */
  load(frames: Frames): Promise<null> {
    this.turn += 1;
    return this.ask<"load">({ kind: "load", frames });
  }

  /**
   * Compares with these options. While one comparison runs only the newest
   * question waits; the ones it replaces are answered with null.
   */
  compare(options: CompareOptions, look: Look | null): Promise<Answers["compare"] | null> {
    return new Promise((give, refuse) => {
      this.queued?.give(null);
      this.queued = { options, look, give, refuse };
      if (!this.busy) void this.next();
    });
  }

  private async next(): Promise<void> {
    const { queued } = this;
    if (!queued) return;
    this.queued = null;
    this.busy = true;
    try {
      queued.give(await this.ask<"compare">({ kind: "compare", options: queued.options, look: queued.look }));
    } catch (error) {
      queued.refuse(error);
    } finally {
      this.busy = false;
      if (this.queued) void this.next();
    }
  }

  paint(look: Look): Promise<Answers["paint"]> {
    return this.ask<"paint">({ kind: "paint", look });
  }

  probe(x: number, y: number, measure: Measure): Promise<Probe | null> {
    return this.ask<"probe">({ kind: "probe", x, y, measure });
  }

  hint(rowsA: number, rowsB: number): Promise<Hint> {
    return this.ask<"hint">({ kind: "hint", rowsA, rowsB });
  }

  lining(rowsA: number, rowsB: number): Promise<Lining> {
    return this.ask<"lining">({ kind: "lining", rowsA, rowsB });
  }

  close(): void {
    this.worker?.terminate();
    this.worker = null;
    this.bench = null;
    this.queued?.give(null);
    this.queued = null;
    this.waiting.clear();
  }
}
