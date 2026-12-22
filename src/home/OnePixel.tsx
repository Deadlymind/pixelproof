"use client";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { type Result, usual } from "@/engine/compare";
import { frameOf, unmoved } from "@/engine/frame";
import { plural, t } from "@/i18n";
import { drawScene, height, lettering, scenes, width } from "@/scenes";
import { canvasOf } from "@/studio/views";
import { useLocale } from "@/use-locale";
import { useEngine, useReady } from "./seen";

const scale = 2;
const wide = width * scale;
const tall = height * scale;
/** The magnifier shows this many pixels, each as a square of `zoom`. */
const lens = 28;
const zoom = 14;
type Point = { x: number; y: number };
type Outcome = { result: Result; difference: HTMLCanvasElement; overlay: HTMLCanvasElement };

const steps = [
  { x: 0, y: -1, name: "Up", icon: ArrowUp },
  { x: -1, y: 0, name: "Left", icon: ArrowLeft },
  { x: 1, y: 0, name: "Right", icon: ArrowRight },
  { x: 0, y: 1, name: "Down", icon: ArrowDown },
];
const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

export function OnePixel() {
  const language = useLocale();
  const root = useRef<HTMLElement>(null);
  const picture = useRef<HTMLCanvasElement>(null);
  const magnifier = useRef<HTMLCanvasElement>(null);
  const seen = useReady(root);
  const engine = useEngine(seen);
  const [screen, setScreen] = useState<HTMLCanvasElement | null>(null);
  /** Where the later screen really sits, and how far it has been moved back. */
  const [offset, setOffset] = useState<Point>({ x: 0, y: 1 });
  const [moved, setMoved] = useState<Point>({ x: 0, y: 0 });
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [search, setSearch] = useState<{ ms: number; shift: Point | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [spot, setSpot] = useState<Point>({ x: 640, y: 466 });
  const at = { x: offset.x + moved.x, y: offset.y + moved.y };

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new language means new words on the screen
  useEffect(() => {
    if (!seen) return;
    let active = true;
    void lettering().then((family) => {
      if (!active) return;
      const canvas = document.createElement("canvas");
      drawScene(canvas, scenes[1], [], family, scale);
      setScreen(canvas);
    });
    return () => {
      active = false;
    };
  }, [seen, language]);

  // Compares the screen with itself, moved. The strip that a move uncovers has nothing to be compared with.
  useEffect(() => {
    if (!engine || !screen) return;
    let active = true;
    const read = (x: number, y: number) => {
      const canvas = document.createElement("canvas");
      canvas.width = wide;
      canvas.height = tall;
      const c = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
      if (!c) return null;
      c.fillStyle = "#ffffff";
      c.fillRect(0, 0, wide, tall);
      c.drawImage(screen, x, y);
      return c.getImageData(0, 0, wide, tall).data;
    };
    const [a, b] = [read(0, 0), read(at.x, at.y)];
    if (!a || !b) return;
    const size = { width: wide, height: tall };
    const { outside } = frameOf(size, size, { ...unmoved, x: at.x, y: at.y });
    void (async () => {
      await engine.load({ ...size, a, b });
      const answer = await engine.compare({ ...usual, outside }, "difference");
      const overlay = await engine.paint("overlay");
      if (!active || !answer?.picture) return;
      setOutcome({ result: answer.result, difference: canvasOf(answer.picture, size), overlay: canvasOf(overlay.picture, size) });
    })().catch(() => undefined);
    return () => {
      active = false;
    };
  }, [engine, screen, at.x, at.y]);

  useEffect(() => {
    if (!outcome) return;
    picture.current?.getContext("2d")?.drawImage(outcome.difference, 0, 0);
  }, [outcome]);
  useEffect(() => {
    const c = magnifier.current?.getContext("2d");
    if (!c || !outcome) return;
    const side = lens * zoom;
    c.imageSmoothingEnabled = false;
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, side, side);
    c.drawImage(outcome.overlay, spot.x - lens / 2, spot.y - lens / 2, lens, lens, 0, 0, side, side);
    // The pixels of the picture as squares.
    c.fillStyle = "rgb(21 21 26 / .09)";
    for (let line = zoom; line < side; line += zoom) {
      c.fillRect(line, 0, 1, side);
      c.fillRect(0, line, side, 1);
    }
  }, [outcome, spot]);

  const find = () => {
    if (!engine) return;
    setBusy(true);
    const start = performance.now();
    engine
      .hint(tall, tall)
      .then(({ shift }) => {
        setSearch({ ms: Math.max(1, Math.round(performance.now() - start)), shift });
        if (shift) setMoved((before) => ({ x: before.x - shift.x, y: before.y - shift.y }));
      })
      .catch(() => undefined)
      .finally(() => setBusy(false));
  };
  const elsewhere = () => {
    const far = () => Math.round((Math.random() - 0.5) * 70) || 3;
    setOffset({ x: far(), y: far() });
    setMoved({ x: 0, y: 0 });
    setSearch(null);
  };
  const look = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const keep = (value: number, side: number) => Math.min(side - lens / 2, Math.max(lens / 2, Math.round(value)));
    setSpot({ x: keep(((event.clientX - box.left) / box.width) * wide, wide), y: keep(((event.clientY - box.top) / box.height) * tall, tall) });
  };

  const aligned = same(at, { x: 0, y: 0 });
  const where = [at.y ? plural(Math.abs(at.y), at.y > 0 ? "{count} pixel lower" : "{count} pixel higher", at.y > 0 ? "{count} pixels lower" : "{count} pixels higher") : "", at.x ? plural(Math.abs(at.x), at.x > 0 ? "{count} pixel to the right" : "{count} pixel to the left", at.x > 0 ? "{count} pixels to the right" : "{count} pixels to the left") : ""].filter(Boolean);
  const place = aligned ? t("The two screens lie exactly on each other.") : where.length > 1 ? t("The later screen sits {first} and {second}.", { first: where[0], second: where[1] }) : t("The later screen sits {first}.", { first: where[0] });

  return (
    <section className="pixel" ref={root}>
      <div className="pixel-text">
        <h2>One pixel lower, and every letter differs</h2>
        <p>This is one screen, taken twice. The second time it had slipped, and a plain comparison calls every letter a change. PixelProof notices the slip and moves the picture back.</p>
        <p className="pixel-share" data-user-content="">
          {outcome ? (
            <>
              <strong>{outcome.result.changed.toLocaleString(language)}</strong> <span>{plural(outcome.result.changed, "changed pixel", "changed pixels")}</span>
            </>
          ) : null}
        </p>
        <p role="status" data-user-content="">
          {place} {search?.shift && aligned ? plural(search.ms, "Found in {total} millisecond.", "Found in {total} milliseconds.", { total: search.ms.toLocaleString(language) }) : ""}
        </p>
        <div className="pixel-actions">
          {aligned ? (
            <button type="button" className="button main" onClick={elsewhere}>
              Move it somewhere else
            </button>
          ) : (
            <button type="button" className="button main" onClick={find} disabled={busy || !outcome} title={busy || !outcome ? t("Comparing…") : undefined}>
              Find the shift
            </button>
          )}
          <fieldset className="pad">
            <legend className="unseen">Move the later screen by one pixel</legend>
            {steps.map(({ x, y, name, icon: Icon }) => (
              <button
                key={name}
                type="button"
                aria-label={name}
                onClick={() => {
                  setMoved((before) => ({ x: before.x + x, y: before.y + y }));
                  setSearch(null);
                }}
              >
                <Icon size={18} aria-hidden="true" />
              </button>
            ))}
          </fieldset>
        </div>
      </div>
      <div className="pixel-pictures">
        <div className="pixel-picture" onPointerMove={(event) => (event.pointerType === "mouse" ? look(event) : undefined)} onPointerDown={look}>
          <img className="first" src="/samples/logbook-shifted.svg" alt="" width={wide} height={tall} />
          <canvas ref={picture} width={wide} height={tall} role="img" aria-label={t("Everything that differs between the two screens, in magenta")} />
          <span className="pixel-spot" aria-hidden="true" style={{ left: `${((spot.x - lens / 2) / wide) * 100}%`, top: `${((spot.y - lens / 2) / tall) * 100}%`, width: `${(lens / wide) * 100}%`, height: `${(lens / tall) * 100}%` }} />
        </div>
        <canvas className="pixel-lens" data-empty={outcome ? undefined : ""} ref={magnifier} width={lens * zoom} height={lens * zoom} role="img" aria-label={t("The marked spot magnified: cyan is the earlier screen, magenta the later one")} />
        <p className="pixel-note">Tap the picture to magnify another spot.</p>
      </div>
    </section>
  );
}
