"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { type Result, shareOf, usual } from "@/engine/compare";
import { plural, t } from "@/i18n";
import { drawWall, wall, wallHeight, wallWidth } from "@/scenes";
import { shortText } from "@/studio/says";
import { plainly, type State, stateOf } from "@/studio/truth";
import { canvasOf } from "@/studio/views";
import { useLocale } from "@/use-locale";
import { useEngine, useReady } from "./seen";

/** The files of a pair, in full size. Both are drawn in the same way, or their smoothed edges would differ. */
const filesOf = (index: number) =>
  [false, true].map((after) => {
    const canvas = document.createElement("canvas");
    drawWall(canvas, index, after);
    return canvas;
  });
const pixelsOf = (canvas: HTMLCanvasElement) => canvas.getContext("2d")?.getImageData(0, 0, canvas.width, canvas.height).data;

export function Wall() {
  const language = useLocale();
  const root = useRef<HTMLElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const places = useRef<Map<Element, DOMRect> | null>(null);
  const engine = useEngine(useReady(root));
  const [results, setResults] = useState<readonly Result[]>([]);
  const [order, setOrder] = useState<readonly number[]>(() => wall.map((_, index) => index));

  // One pair after another, at most one in a frame, so that the page keeps moving.
  useEffect(() => {
    if (!engine) return;
    let active = true;
    void (async () => {
      const done: Result[] = [];
      for (const index of wall.keys()) {
        await new Promise(requestAnimationFrame);
        if (!active) return;
        const [before, after] = filesOf(index);
        const [a, b] = [pixelsOf(before), pixelsOf(after)];
        if (!a || !b) return;
        await engine.load({ width: after.width, height: after.height, a, b });
        const answer = await engine.compare(usual, "difference");
        const c = canvases.current[index]?.getContext("2d");
        if (!active || !answer?.picture || !c) return;
        c.imageSmoothingQuality = "high";
        c.drawImage(answer.result.changed ? canvasOf(answer.picture, answer.result) : after, 0, 0, wallWidth, wallHeight);
        done.push(answer.result);
        setResults([...done]);
      }
      places.current = new Map([...(list.current?.children ?? [])].map((item) => [item, item.getBoundingClientRect()]));
      setOrder([...wall.keys()].sort((one, two) => shareOf(done[two]) - shareOf(done[one]) || one - two));
    })().catch(() => undefined);
    return () => {
      active = false;
    };
  }, [engine]);

  // Every screen slides from where it was to where it belongs now.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the order has changed
  useLayoutEffect(() => {
    const was = places.current;
    places.current = null;
    if (!was || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const [item, from] of was) {
      const to = item.getBoundingClientRect();
      if (from.x !== to.x || from.y !== to.y) item.animate([{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.8,.3,1)" });
    }
  }, [order]);

  const judged = results.map(plainly);
  const count = (state: State) => judged.filter((one) => stateOf(one) === state).length;
  const figures = { changed: count("changed"), within: count("within"), same: count("same"), ms: Math.max(1, Math.round(results.reduce((sum, { ms }) => sum + ms, 0))).toLocaleString(language) };
  const sum = figures.within ? t("{changed} changed, {within} within the tolerance, {same} identical, {ms} milliseconds.", figures) : t("{changed} changed, {same} identical, {ms} milliseconds.", figures);
  const all = results.length === wall.length;
  return (
    <section className="wall" ref={root}>
      <div className="wall-head">
        <h2>A whole folder at once, the worst first</h2>
        <div>
          <p>Choose a folder with the old pictures and one with the new. PixelProof matches them by name and puts what changed most at the top.</p>
          <a className="button" href="/editor/?sample=set">
            Open these 24 in the editor
          </a>
        </div>
      </div>
      <p className="wall-figures" role="status" data-user-content="">
        {all ? `${plural(wall.length, "{count} pair compared", "{count} pairs compared")}, ${sum}` : results.length ? t("{done} of {all} compared", { done: results.length, all: wall.length }) : plural(wall.length, "{count} pair of screens", "{count} pairs of screens")}
      </p>
      <ol className="wall-grid" ref={list}>
        {order.map((index) => (
          <li key={wall[index].file} data-changed={results[index] ? results[index].changed > 0 : undefined}>
            <span className="wall-picture" aria-hidden="true">
              <img className="first" src={`/samples/wall-${wall[index].file}.svg`} alt="" width={wallWidth} height={wallHeight} />
              <canvas
                ref={(canvas) => {
                  canvases.current[index] = canvas;
                }}
                width={wallWidth}
                height={wallHeight}
              />
            </span>
            <span className="wall-name" translate="no">
              {wall[index].file}
            </span>
            <span className="wall-share" data-user-content="">
              {judged[index] ? shortText(judged[index]) : ""}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
