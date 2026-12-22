"use client";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { percent, type Result, usual } from "@/engine/compare";
import { plural, t } from "@/i18n";
import { drawScene, height, lettering, scenes, width } from "@/scenes";
import { canvasOf, drawView, isFound, type Layers, type View, viewNames } from "@/studio/views";
import { Slide } from "@/ui/Slide";
import { useLocale } from "@/use-locale";
import { useEngine, useReady } from "./seen";

const scale = 2;
const changes = ["islet", "buoy", "whale", "compass", "legend", "house", "wind"];
const shown = ["split", "blend", "difference", "mask"] as const;
const about: Record<(typeof shown)[number], string> = {
  split: "The earlier screen lies left of the edge, the later one right of it. Drag the edge across.",
  blend: "The later screen lies on the earlier one. Fade it in and only what changed moves.",
  difference: "Everything that stayed the same steps back, and what changed turns magenta.",
  mask: "White where something changed, black everywhere else. That is the one for scripts.",
};

export function Ways() {
  const language = useLocale();
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const seen = useReady(root);
  const engine = useEngine(seen);
  const [view, setView] = useState<(typeof shown)[number]>("split");
  const [split, setSplit] = useState(50);
  const [blend, setBlend] = useState(50);
  const [tolerance, setTolerance] = useState(usual.tolerance);
  const [pair, setPair] = useState<{ a: HTMLCanvasElement; b: HTMLCanvasElement } | null>(null);
  const [found, setFound] = useState<{ result: Result; painted: HTMLCanvasElement } | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new language means new words on the screens
  useEffect(() => {
    if (!engine) return;
    let active = true;
    void lettering().then((family) => {
      if (!active) return;
      const [a, b] = [document.createElement("canvas"), document.createElement("canvas")];
      drawScene(a, scenes[2], [], family, scale);
      drawScene(b, scenes[2], changes, family, scale);
      const read = (from: HTMLCanvasElement) => from.getContext("2d")?.getImageData(0, 0, from.width, from.height).data;
      const [one, two] = [read(a), read(b)];
      if (!one || !two) return;
      setPair({ a, b });
      void engine.load({ width: a.width, height: a.height, a: one, b: two }).catch(() => undefined);
      setFound(null);
    });
    return () => {
      active = false;
    };
  }, [engine, language]);

  useEffect(() => {
    if (!engine || !pair || !isFound(view)) return;
    let active = true;
    engine
      .compare({ ...usual, tolerance }, view)
      .then((answer) => {
        if (active && answer?.picture) setFound({ result: answer.result, painted: canvasOf(answer.picture, answer.result.width, answer.result.height) });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [engine, pair, view, tolerance]);

  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (!c || !pair) return;
    const layers: Layers = { ...pair, painted: found?.painted ?? null, width: pair.a.width, height: pair.a.height };
    drawView(c, view as View, layers, (view === "split" ? split : blend) / 100);
  }, [pair, found, view, split, blend]);

  const drag = (event: PointerEvent<HTMLElement>) => {
    if (view !== "split" || !(event.buttons & 1)) return;
    const box = event.currentTarget.getBoundingClientRect();
    setSplit(Math.round(Math.min(100, Math.max(0, ((event.clientX - box.left) / box.width) * 100))));
  };
  const figures = found && (view === "difference" || view === "mask") ? found.result : null;

  return (
    <section className="ways" ref={root}>
      <h2>Four ways to look at the same pair</h2>
      <fieldset className="ways-switch">
        <legend className="unseen">View</legend>
        {shown.map((name) => (
          <label key={name}>
            <input type="radio" name="way" checked={view === name} onChange={() => setView(name)} />
            <span>{viewNames[name]}</span>
          </label>
        ))}
      </fieldset>
      <div
        className="ways-picture"
        data-view={view}
        onPointerDown={(event) => {
          if (view !== "split") return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag(event);
        }}
        onPointerMove={drag}
      >
        <img className="first" src="/samples/chart-before.svg" alt="" width={width * scale} height={height * scale} />
        <img className="first ways-later" src="/samples/chart-after.svg" alt="" width={width * scale} height={height * scale} />
        <canvas ref={canvas} width={width * scale} height={height * scale} role="img" aria-label={t("A sea chart before and after seven changes")} />
        {view === "split" ? (
          <span className="edge" style={{ left: `${split}%` }} aria-hidden="true">
            <i />
          </span>
        ) : null}
      </div>
      <div className="ways-control">
        <p>{about[view]}</p>
        {view === "split" ? <Slide label={t("Split position")} value={split} unit="%" from="var(--before)" to="var(--after)" onChange={setSplit} /> : null}
        {view === "blend" ? <Slide label={t("Blend position")} value={blend} unit="%" from="var(--after)" to="var(--before)" onChange={setBlend} /> : null}
        {isFound(view) ? <Slide label={t("Tolerance")} value={tolerance} unit="%" onChange={setTolerance} /> : null}
        <p className="ways-figures" role="status" data-user-content="">
          {figures ? `${plural(figures.areas.length, "{count} changed area", "{count} changed areas")}, ${percent(figures.changed, figures.compared, language)}` : null}
        </p>
      </div>
    </section>
  );
}
