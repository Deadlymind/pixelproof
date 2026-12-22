"use client";
import { percent } from "../engine/compare";
import { t } from "@/i18n";
import { Slide } from "@/ui/Slide";
import { areasText, pixelsText } from "./exports";
import type { Shown } from "./useProof";

/** The result in one large figure and one line. */
export function Verdict({ shown, busy, language }: { shown: Shown | null; busy: boolean; language: string }) {
  const result = shown?.result;
  const scale = shown?.composed.scale ?? 1;
  return (
    <div className="verdict" data-busy={busy || undefined}>
      <p className="figure" aria-hidden="true" data-user-content="">
        {result ? percent(result.changed, result.compared, language) : "–"}
      </p>
      <p className="verdict-text" role="status" data-user-content="">
        {result ? (
          <>
            <strong>{areasText(result)}</strong> <span>{pixelsText(result)}</span> <span>{t("Compared in {ms} milliseconds.", { ms: Math.max(1, Math.round(result.ms)).toLocaleString(language) })}</span>
          </>
        ) : busy ? (
          t("Comparing…")
        ) : (
          t("There is nothing to compare yet.")
        )}
        {scale < 1 ? <small>{t("Both pictures were made smaller, to {scale} of their size, because they are too large for a browser.", { scale: scale.toLocaleString(language, { style: "percent" }) })}</small> : null}
      </p>
    </div>
  );
}

export function Tolerance({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <Slide label={t("Tolerance")} value={value} step={0.5} unit="%" onChange={onChange} />;
}
