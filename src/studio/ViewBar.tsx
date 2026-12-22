"use client";
import { Minus, Plus, Scan } from "lucide-react";
import { useSyncExternalStore } from "react";
import { t } from "@/i18n";
import { Slide } from "@/ui/Slide";
import type { Eye } from "./eye";
import { ViewIcon } from "./ViewIcon";
import { type View, viewNames, viewNotes, views } from "./views";

type Props = {
  view: View;
  onView: (view: View) => void;
  split: number;
  blend: number;
  onSplit: (value: number) => void;
  onBlend: (value: number) => void;
  eye: Eye;
  language: string;
};

/** Everything about looking: the view, its slider and the zoom. */
export function ViewBar({ view, onView, split, blend, onSplit, onBlend, eye, language }: Props) {
  return (
    <div className="viewbar" data-view={view}>
      <div className="viewbar-row">
        <fieldset className="view-switch">
          <legend className="unseen">View</legend>
          {views.map((name) => (
            <label key={name} title={t(viewNotes[name])}>
              <input type="radio" name="view" value={name} checked={view === name} onChange={() => onView(name)} />
              <ViewIcon view={name} />
              <span>{viewNames[name]}</span>
            </label>
          ))}
        </fieldset>
        <div className="view-more">
          <div className="view-slide">
            {view === "split" ? <Slide label={t("Split position")} value={Math.round(split)} unit="%" from="var(--before)" to="var(--after)" onChange={onSplit} /> : null}
            {view === "blend" ? <Slide label={t("Blend position")} value={Math.round(blend)} unit="%" from="var(--after)" to="var(--before)" onChange={onBlend} /> : null}
          </div>
          <div className="view-zoom">
            <Zoom eye={eye} language={language} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Zoom({ eye, language }: { eye: Eye; language: string }) {
  const camera = useSyncExternalStore(
    eye.subscribe,
    () => eye.camera,
    () => eye.camera,
  );
  const now = camera.zoom.toLocaleString(language, { style: "percent" });
  return (
    <>
      <button type="button" className="icon-button" aria-label="Zoom out" title="Zoom out" onClick={() => eye.step(-1)}>
        <Minus size={20} aria-hidden="true" />
      </button>
      <span className="zoom-now">
        <span data-user-content="" aria-hidden="true">
          {now}
        </span>
        <select aria-label={t("Zoom")} value="" onChange={(event) => (event.target.value === "fit" ? eye.fit() : eye.zoom(Number(event.target.value) / 100, undefined, true))}>
          <option value="" disabled hidden data-user-content="">
            {now}
          </option>
          <option value="fit">Fit to view</option>
          {[50, 100, 150, 200, 400, 800, 1600].map((percent) => (
            <option key={percent} value={percent} data-user-content="">
              {(percent / 100).toLocaleString(language, { style: "percent" })}
            </option>
          ))}
        </select>
      </span>
      <button type="button" className="icon-button" aria-label="Zoom in" title="Zoom in" onClick={() => eye.step(1)}>
        <Plus size={20} aria-hidden="true" />
      </button>
      <button type="button" className="icon-button" aria-label="Fit to view" title="Fit to view" onClick={() => eye.fit()}>
        <Scan size={19} aria-hidden="true" />
      </button>
    </>
  );
}
