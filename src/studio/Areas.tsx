"use client";
import { ChevronDown, ChevronUp, Crosshair, EyeOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Area } from "../engine/areas";
import { plural, t } from "@/i18n";
import type { Point } from "./camera";
import { Crop } from "./Crop";
import { sizeText } from "./exports";
import type { Shown } from "./useProof";

type Props = {
  shown: Shown;
  chosen: number;
  tolerance: number;
  language: string;
  onChoose: (index: number) => void;
  onStep: (direction: 1 | -1) => void;
  onIgnore: (area: Area) => void;
  onTolerance: (value: number) => void;
  /** Goes to one pixel and shows its figures. */
  onSpot: (spot: Point) => void;
};

/** Everything that changed, one row for each area, with a picture of it before and after. */
export function Areas({ shown, chosen, tolerance, language, onChoose, onStep, onIgnore, onTolerance, onSpot }: Props) {
  const list = useRef<HTMLOListElement>(null);
  const [largest, setLargest] = useState(false);
  const { result, composed } = shown;
  const { areas, more, peak, peakAt } = result;
  const number = (value: number) => value.toLocaleString(language);
  const strongest = number(Math.max(0.1, Math.round(peak * 10) / 10));

  // Choosing an area on the picture brings its row into view. Only the list moves, never the page.
  useEffect(() => {
    const row = list.current?.querySelector<HTMLElement>("[data-on]");
    const box = row?.closest<HTMLElement>("[data-scrolls]");
    if (!row || !box) return;
    const [top, bottom] = [row.offsetTop - box.offsetTop, row.offsetTop - box.offsetTop + row.offsetHeight];
    if (top < box.scrollTop) box.scrollTo({ top: top - 8 });
    else if (bottom > box.scrollTop + box.clientHeight) box.scrollTo({ top: Math.min(top - 8, bottom - box.clientHeight + 8) });
  }, [chosen]);

  if (!areas.length) {
    return (
      <div className="none">
        <h2>Nothing changed</h2>
        {peak > 0 && tolerance > 0 ? (
          <>
            <p data-user-content="">{t("The strongest difference is {peak}%. The tolerance is {tolerance}%, so it does not count.", { peak: strongest, tolerance: number(tolerance) })}</p>
            <button type="button" className="button" onClick={() => onTolerance(0)}>
              Count every difference
            </button>
          </>
        ) : (
          <p>{result.hidden.some(Boolean) ? "Apart from the ignored zones, both pictures are the same in every pixel." : "Both pictures are the same in every pixel."}</p>
        )}
      </div>
    );
  }
  const order = areas.map((_, index) => index);
  if (largest) order.sort((one, two) => areas[two].pixels - areas[one].pixels || one - two);
  return (
    <>
      <div className="areas-head">
        <label className="pick">
          <span className="unseen">Order of the areas</span>
          <select value={largest ? "largest" : "reading"} onChange={(event) => setLargest(event.target.value === "largest")}>
            <option value="reading">From top to bottom</option>
            <option value="largest">Largest first</option>
          </select>
        </label>
        <button type="button" className="icon-button" aria-label="Previous area" title="Previous area" onClick={() => onStep(-1)}>
          <ChevronUp size={20} aria-hidden="true" />
        </button>
        <button type="button" className="icon-button" aria-label="Next area" title="Next area" onClick={() => onStep(1)}>
          <ChevronDown size={20} aria-hidden="true" />
        </button>
      </div>
      <ol className="areas" ref={list} data-user-content="">
        {order.map((index) => {
          const area = areas[index];
          const on = index === chosen;
          const count = plural(area.pixels, "{total} changed pixel", "{total} changed pixels", { total: number(area.pixels) });
          return (
            <li key={`${area.x} ${area.y} ${area.w} ${area.h}`} data-on={on || undefined}>
              <button type="button" className="area" aria-pressed={on} onClick={() => onChoose(on ? -1 : index)}>
                <span className="tag">
                  <span className="unseen">{t("Area")}</span> {index + 1}
                </span>
                <Crop composed={composed} area={area} />
                <span className="area-text">
                  <strong>{sizeText(area, language)}</strong> <small>{count}</small>
                </span>
              </button>
              {on ? (
                <button type="button" className="button small" onClick={() => onIgnore(area)}>
                  <EyeOff size={17} aria-hidden="true" />
                  {t("Ignore this area")}
                </button>
              ) : null}
            </li>
          );
        })}
      </ol>
      {peakAt ? (
        <button type="button" className="peak" data-user-content="" onClick={() => onSpot(peakAt)}>
          <Crosshair size={20} aria-hidden="true" />
          <span>
            <strong>{t("Strongest difference, {peak}%", { peak: strongest })}</strong> <small>{t("One pixel at X {x}, Y {y}", peakAt)}</small>
          </span>
        </button>
      ) : null}
      {more ? <p className="note" data-user-content="">{plural(more, "{count} more small area is not listed. Raise the tolerance, or join areas over a larger distance.", "{count} more small areas are not listed. Raise the tolerance, or join areas over a larger distance.")}</p> : null}
    </>
  );
}
