"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Area } from "../engine/areas";
import { percent } from "../engine/compare";
import { t } from "@/i18n";
import { Figure } from "@/ui/Figure";
import { Slide } from "@/ui/Slide";
import { areasText, countText, pixelsText, sizeText, timeText, western } from "./exports";
import type { Shown } from "./useProof";

type Props = {
  shown: Shown | null;
  busy: boolean;
  /** Whether both pictures are there and the comparison failed all the same. */
  stopped: boolean;
  language: string;
  /** The place of the chosen area in the list, or -1. */
  chosen: number;
  onStep: (direction: 1 | -1) => void;
};

/**
 * The result in one large figure and one line. On a phone the list may be
 * closed, so there it also steps from area to area and says which one it is.
 */
export function Verdict({ shown, busy, stopped, language, chosen, onStep }: Props) {
  const result = shown?.result;
  const scale = shown?.composed.scale ?? 1;
  const area: Area | undefined = result?.areas[chosen];
  return (
    <div className="verdict" data-busy={busy || undefined}>
      <Figure text={result?.compared ? percent(result.changed, result.compared, western(language)) : "?"} />
      <p className="verdict-text" role="status" data-user-content="">
        {result?.compared ? (
          <>
            <strong>{areasText(result)}</strong> <span className="verdict-long">{pixelsText(result)}</span> <span className="verdict-long">{timeText(result.ms, language)}</span>
            <span className="verdict-short">{countText(result.changed, language)}</span>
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
        {scale < 1 ? <small>{t("Both pictures were made smaller, to {scale} of their size, because they are too large for a browser.", { scale: scale.toLocaleString(language, { style: "percent" }) })}</small> : null}
      </p>
      {result && area ? (
        <p className="verdict-area" data-user-content="">
          <strong>{t("Area {number} of {count}", { number: chosen + 1, count: result.areas.length })}</strong> <span>{sizeText(area, language)}</span>
        </p>
      ) : null}
      {result?.areas.length ? (
        <div className="verdict-steps">
          <button type="button" className="icon-button" aria-label="Previous area" title="Previous area" onClick={() => onStep(-1)}>
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          <button type="button" className="icon-button" aria-label="Next area" title="Next area" onClick={() => onStep(1)}>
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function Tolerance({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <Slide label={t("Tolerance")} value={value} step={0.5} unit="%" onChange={onChange} />;
}
