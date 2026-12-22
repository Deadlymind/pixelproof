import { type Ask, Bench, cargo } from "./bench";

const bench = new Bench();

self.onmessage = ({ data }: MessageEvent<{ id: number; ask: Ask }>) => {
  try {
    const answer = bench.answer(data.ask);
    self.postMessage({ id: data.id, answer }, { transfer: cargo(answer) });
  } catch (error) {
    self.postMessage({ id: data.id, error: error instanceof Error ? error.message : "" });
  }
};
// The page sends nothing before it has heard from here.
self.postMessage({ id: 0 });
