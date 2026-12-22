"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { compare, percent, type Result, usual } from "@/engine/compare";
import { paint } from "@/engine/paint";
import { plural, t } from "@/i18n";
import { drawWall, wall, wallHeight, wallWidth } from "@/scenes";
import { useLocale } from "@/use-locale";
import { useReady } from "./seen";

const share = (result: Result | undefined) => (result ? result.changed / Math.max(1, result.compared) : -1);

export function Wall() {
  const language = useLocale();
  const root = useRef<HTMLElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const places = useRef<Map<Element, DOMRect> | null>(null);
  const near = useReady(root);
  const [results, setResults] = useState<readonly Result[]>([]);
  const [order, setOrder] = useState<readonly number[]>(() => wall.map((_, index) => index));

  // One pair after another, a few per frame, so that the page keeps moving.
  useEffect(() => {
    if (!near) return;
    let frame = 0;
    let index = 0;
    const done: Result[] = [];
    const before = document.createElement("canvas");
    const step = () => {
      for (let turn = 0; turn < 2 && index < wall.length; turn += 1, index += 1) {
        const canvas = canvases.current[index];
        const c = canvas?.getContext("2d");
        if (!canvas || !c) return;
        drawWall(before, index, false, 1);
        drawWall(canvas, index, true, 1);
        const a = before.getContext("2d")?.getImageData(0, 0, wallWidth, wallHeight).data;
        const b = c.getImageData(0, 0, wallWidth, wallHeight).data;
        if (!a) return;
        const { result, map } = compare(a, b, wallWidth, wallHeight, usual);
        if (result.changed) c.putImageData(new ImageData(paint("difference", a, b, map), wallWidth, wallHeight), 0, 0);
        done.push(result);
      }
      setResults([...done]);
      if (index < wall.length) {
        frame = requestAnimationFrame(step);
        return;
      }
      places.current = new Map([...(list.current?.children ?? [])].map((item) => [item, item.getBoundingClientRect()]));
      setOrder(wall.map((_, one) => one).sort((one, two) => share(done[two]) - share(done[one]) || one - two));
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [near]);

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

  const changed = results.filter((result) => result.changed).length;
  const ms = results.reduce((sum, result) => sum + result.ms, 0);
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
        {all ? `${plural(wall.length, "{count} pair compared", "{count} pairs compared")}, ${t("{changed} changed, {same} identical, {ms} milliseconds.", { changed, same: wall.length - changed, ms: Math.max(1, Math.round(ms)) })}` : results.length ? t("{done} of {all} compared", { done: results.length, all: wall.length }) : plural(wall.length, "{count} pair of screens", "{count} pairs of screens")}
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
              {wall[index].file}.png
            </span>
            <span className="wall-share" data-user-content="">
              {results[index] ? (results[index].changed ? percent(results[index].changed, results[index].compared, language) : t("Identical")) : ""}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
