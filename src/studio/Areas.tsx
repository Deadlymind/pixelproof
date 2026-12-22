"use client";
import { ChevronDown, ChevronUp, Crosshair, Eye, EyeOff } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Area } from "../engine/areas";
import { clearing } from "../engine/compare";
import { plural, t } from "@/i18n";
import type { Point } from "./camera";
import { Crop } from "./Crop";
import { Reasons } from "./Reasons";
import { showChosen } from "./rows";
import { countText, peakText, resultText, sizeText } from "./says";
import type { Shown } from "./useProof";
import type { Settings } from "./work";

type Props = {
  shown: Shown;
  chosen: number;
  /** Whether the list can be seen. On a phone it may be closed. */
  open: boolean;
  /** One of the files is a JPEG or the like, which leaves faint specks. */
  lossy: boolean;
  language: string;
  /** Whether frames and numbers are drawn on the picture. */
  marks: boolean;
  onMarks: (on: boolean) => void;
  onChoose: (index: number) => void;
  onStep: (direction: 1 | -1) => void;
  onIgnore: (area: Area) => void;
  onSettings: (change: Partial<Settings>) => void;
  onZones: () => void;
  onMoveBack: () => void;
  /** Goes to one pixel and shows its figures. */
  onSpot: (spot: Point) => void;
};

/** Everything that changed, one row for each area, with a picture of it before and after. */
export function Areas({ shown, chosen, open, lossy, language, marks, onMarks, onChoose, onStep, onIgnore, onSettings, onZones, onMoveBack, onSpot }: Props) {
  const list = useRef<HTMLOListElement>(null);
  const [largest, setLargest] = useState(false);
  const { result, composed, settings } = shown;
  const { areas, more, peak, peakAt } = result;
  const needed = lossy ? clearing(areas, settings.tolerance) : null;

  // Choosing an area on the picture brings its row into view.
  // biome-ignore lint/correctness/useExhaustiveDependencies: another area, or a list that opens, is what starts it
  useEffect(() => showChosen(list.current), [chosen, open]);
  const ignore = (area: Area, index: number, keys: boolean) => {
    onIgnore(area);
    // The row goes. Somebody on the keyboard goes on with the one that takes its place.
    if (keys) requestAnimationFrame(() => list.current?.querySelectorAll<HTMLElement>(".area")[Math.min(index, areas.length - 2)]?.focus());
  };
  const acts = useRef({ choose: onChoose, ignore });
  useEffect(() => {
    acts.current = { choose: onChoose, ignore };
  });
  // Up to 600 rows: they are made again when something in them has changed, and not for every step of a slider.
  const rows = useMemo(() => {
    const order = areas.map((_, index) => index);
    if (largest) order.sort((one, two) => areas[two].pixels - areas[one].pixels || one - two);
    return order.map((index, at) => {
      const area = areas[index];
      const on = index === chosen;
      return (
        <li key={`${area.x} ${area.y} ${area.w} ${area.h}`} data-on={on || undefined}>
          <button type="button" className="area" aria-pressed={on} onClick={() => acts.current.choose(on ? -1 : index)}>
            <span className="tag">
              <span className="unseen">{t("Area")}</span> {index + 1}
            </span>
            <Crop composed={composed} area={area} />
            <span className="area-text">
              <strong>{sizeText(area)}</strong> <small>{countText(area.pixels)}</small>
            </span>
          </button>
          {on ? (
            <button type="button" className="button small" onClick={(event) => acts.current.ignore(area, at, !event.detail)}>
              <EyeOff size={17} aria-hidden="true" />
              {t("Ignore this area")}
            </button>
          ) : null}
        </li>
      );
    });
  }, [areas, largest, chosen, composed, language]);

  if (!result.compared) {
    return (
      <div className="none">
        <h2>Nothing is left to compare</h2>
        <p>Zones cover the whole picture, or the later one was moved out of sight.</p>
      </div>
    );
  }
  if (!areas.length) return <Reasons shown={shown} onSettings={onSettings} onZones={onZones} onMoveBack={onMoveBack} />;
  return (
    <>
      <p className="areas-sum" data-user-content="">
        {resultText(shown, settings.background)}
      </p>
      {needed ? (
        <div className="specks" data-user-content="">
          <p>{t("JPEG, WebP and AVIF leave faint specks around edges.")}</p>
          <button type="button" className="button small" onClick={() => onSettings({ tolerance: needed })}>
            {t("Raise the tolerance to {value}%", { value: needed.toLocaleString(language) })}
          </button>
        </div>
      ) : null}
      <div className="areas-head">
        <label className="pick">
          <span className="unseen">Order of the areas</span>
          <select value={largest ? "largest" : "reading"} onChange={(event) => setLargest(event.target.value === "largest")}>
            <option value="reading">From top to bottom</option>
            <option value="largest">Largest first</option>
          </select>
        </label>
        <button type="button" className="icon-button" aria-label={marks ? "Hide the marks" : "Show the marks"} title={marks ? "Hide the marks" : "Show the marks"} onClick={() => onMarks(!marks)}>
          {marks ? <Eye size={20} aria-hidden="true" /> : <EyeOff size={20} aria-hidden="true" />}
        </button>
        <span className="areas-steps">
          <button type="button" className="icon-button" aria-label="Previous area" title="Previous area" onClick={() => onStep(-1)}>
            <ChevronUp size={20} aria-hidden="true" />
          </button>
          <button type="button" className="icon-button" aria-label="Next area" title="Next area" onClick={() => onStep(1)}>
            <ChevronDown size={20} aria-hidden="true" />
          </button>
        </span>
      </div>
      <ol className="areas" ref={list} data-user-content="">
        {rows}
      </ol>
      {peakAt ? (
        <button type="button" className="peak" data-user-content="" onClick={() => onSpot(peakAt)}>
          <Crosshair size={20} aria-hidden="true" />
          <span>
            <strong>{t("Strongest difference, {peak}%", { peak: peakText(peak) })}</strong> <small>{t("One pixel at X {x}, Y {y}", peakAt)}</small>
          </span>
        </button>
      ) : null}
      {more ? <p className="note" data-user-content="">{plural(more, "{count} more small area is not listed. Raise the tolerance, or join areas over a larger distance.", "{count} more small areas are not listed. Raise the tolerance, or join areas over a larger distance.")}</p> : null}
    </>
  );
}
