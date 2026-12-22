import { afterEach, expect, test, vi } from "vitest";
import type { Ask } from "./bench";
import { Engine } from "./client";
import { usual } from "./compare";
import { Sheet } from "./picture.fixture";

const frames = () => ({ width: 60, height: 40, a: new Sheet(60, 40).data.slice(), b: new Sheet(60, 40).box(10, 10, 8, 6).data.slice() });
const found = { changed: 48, areas: [{ x: 10, y: 10, w: 8, h: 6 }] };
type Message = { id: number; ask: Ask };

/** Stands in for a worker and does what the test tells it to. */
class FakeWorker {
  static asked: Message[] = [];
  static last: FakeWorker;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  constructor() {
    FakeWorker.last = this;
    FakeWorker.asked = [];
  }
  postMessage(message: Message) {
    FakeWorker.asked.push(message);
  }
  terminate() {}
  hello() {
    this.onmessage?.({ data: { id: 0 } });
  }
  die() {
    this.onerror?.(new Event("error", { cancelable: true }));
  }
}
const soon = () => new Promise((go) => setTimeout(go));

afterEach(() => {
  vi.unstubAllGlobals();
});

test("does the work on the page where there are no workers", async () => {
  vi.stubGlobal("Worker", undefined);
  const engine = new Engine();
  await engine.load(frames());
  const answer = await engine.compare(usual, "mask");
  expect(answer?.result).toMatchObject(found);
  expect(answer?.picture?.length).toBe(60 * 40 * 4);
  expect(await engine.probe(12, 12, "channel")).toEqual({ a: [255, 255, 255], b: [0, 0, 0], distance: 100 });
  engine.close();
});

test("loses nothing when the worker never starts", async () => {
  vi.stubGlobal("Worker", FakeWorker);
  const engine = new Engine();
  const loaded = engine.load(frames());
  const answer = engine.compare(usual, null);
  await soon();
  expect(FakeWorker.asked).toEqual([]);
  FakeWorker.last.die();
  await loaded;
  expect((await answer)?.result).toMatchObject(found);
});

test("sends its questions in order once the worker is there", async () => {
  vi.stubGlobal("Worker", FakeWorker);
  const engine = new Engine();
  void engine.load(frames());
  void engine.compare(usual, null);
  void engine.hint(40, 40);
  FakeWorker.last.hello();
  await soon();
  expect(FakeWorker.asked.map(({ ask }) => ask.kind)).toEqual(["load", "compare", "hint"]);
});

test("gives up what it was asked when the worker dies", async () => {
  vi.stubGlobal("Worker", FakeWorker);
  const engine = new Engine();
  FakeWorker.last.hello();
  const loaded = engine.load(frames()).then(
    () => "loaded",
    (error: Error) => error.message,
  );
  await soon();
  FakeWorker.last.die();
  expect(await loaded).toBe("The comparison stopped.");
});

test("answers only the newest of the questions that wait", async () => {
  vi.stubGlobal("Worker", undefined);
  const engine = new Engine();
  await engine.load(frames());
  const answers = await Promise.all([1, 2, 3, 4].map((tolerance) => engine.compare({ ...usual, tolerance }, null)));
  expect(answers.map((answer) => answer !== null)).toEqual([true, false, false, true]);
});
