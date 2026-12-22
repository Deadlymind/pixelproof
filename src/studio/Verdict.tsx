"use client";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, EyeOff } from "lucide-react";
import type { MouseEvent } from "react";
import type { Area } from "../engine/areas";
import { percent } from "../engine/compare";
import { t } from "@/i18n";
import { Figure } from "@/ui/Figure";
import { Slide } from "@/ui/Slide";
import { western } from "./exports";
import { areasText, inShort, resultText, shortText, sizeText, smallerText, timeText } from "./says";
import type { Shown } from "./useProof";

type Props = {
  shown: Shown | null;
  busy: boolean;
  /** Whether both pictures are there and the comparison failed all the same. */
  stopped: boolean;
  language: string;
  /** The place of the chosen area in the list, or -1. */
  chosen: number;
  /** Whether the list below can be seen, and the id of it. */
  open: boolean;
  panel: string;
  onOpen: (open: boolean) => void;
  onStep: (direction: 1 | -1) => void;
  /** Leaves the chosen area out of the result. */
  onIgnore: () => void;
};

/**
 * The result in one large figure and a few sentences. On a phone this is one
 * row, and the handle of the list: it opens it, steps from area to area without
 * it, and says which one it is.
 */
export function Verdict({ shown, busy, stopped, language, chosen, open, panel, onOpen, onStep, onIgnore }: Props) {
  const result = shown?.result;
  const scale = shown?.composed.ruler.scale ?? 1;
  const area: Area | undefined = result?.areas[chosen];
  /** A tap beside the buttons does what the last one of them does. */
  const tap = (event: MouseEvent) => {
    if (!(event.target instanceof Element && event.target.closest("button"))) onOpen(!open);
  };
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the button at the end does the same with keys
    // biome-ignore lint/a11y/noStaticElementInteractions: it is only a larger place to tap
    <div className="verdict" data-busy={busy || undefined} data-area={area ? chosen + 1 : undefined} onClick={tap}>
      <Figure text={result?.compared ? percent(result.changed, result.compared, western(language)) : "?"} />
      <p className="verdict-text" role="status" data-user-content="">
        {shown && result?.compared ? (
          <>
            <strong>{result.changed ? areasText(result) : shortText(shown)}</strong> {result.changed ? <span className="verdict-long">{resultText(shown, shown.settings.background)}</span> : null} <span className="verdict-long">{timeText(result.ms)}</span>
            {result.changed ? <span className="verdict-short">{inShort(result.changed)}</span> : null}
          </>
        ) : result ? (
          t("Nothing is left to compare")
        ) : busy ? (
          t("Comparing…")
        ) : stopped ? (
          t("There is no result.")
        ) : (
          t("There is nothing to compare yet.")
        )}
        {scale < 1 ? (
          <small>
            {smallerText(scale)} {t("Places and sizes are those of the files, to within a pixel or two.")}
          </small>
        ) : null}
      </p>
      {result && area ? (
        <p className="verdict-area" data-user-content="">
          <strong>{t("Area {number} of {count}", { number: chosen + 1, count: result.areas.length })}</strong> <span>{sizeText(area)}</span>
        </p>
      ) : null}
      <div className="verdict-steps">
        {area ? (
          <>
            <button type="button" className="icon-button" aria-label="Ignore this area" title="Ignore this area" onClick={onIgnore}>
              <EyeOff size={20} aria-hidden="true" />
            </button>
            <button type="button" className="icon-button step" aria-label="Previous area" title="Previous area" onClick={() => onStep(-1)}>
              <ChevronLeft size={22} aria-hidden="true" />
            </button>
          </>
        ) : null}
        {result?.areas.length ? (
          <button type="button" className="icon-button step" aria-label="Next area" title="Next area" onClick={() => onStep(1)}>
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        ) : null}
        <button type="button" className="icon-button" aria-label="Areas, zones and settings" title="Areas, zones and settings" aria-expanded={open} aria-controls={panel} onClick={() => onOpen(!open)}>
          {open ? <ChevronDown size={22} aria-hidden="true" /> : <ChevronUp size={22} aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}

export function Tolerance({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <Slide label={t("Tolerance")} value={value} step={0.5} unit="%" onChange={onChange} />;
}
