"use client";
import { Contrast, ListPlus, SquareDashed, Undo2 } from "lucide-react";
import type { ReactNode } from "react";
import { t } from "@/i18n";
import { reasonText, sizesText } from "./says";
import { reasonsOf } from "./truth";
import type { Shown } from "./useProof";
import type { Settings } from "./work";

type Props = {
  shown: Shown;
  onSettings: (change: Partial<Settings>) => void;
  /** Opens the list of zones. */
  onZones: () => void;
  /** Takes a move back. */
  onMoveBack: () => void;
};

/**
 * No area to list. Either there is no difference at all, or there is one that
 * does not count: then each reason comes with a way to see what it left out.
 */
export function Reasons({ shown, onSettings, onZones, onMoveBack }: Props) {
  const reasons = reasonsOf(shown);
  const { background } = shown.settings;
  if (!reasons.length) {
    return (
      <div className="none">
        <h2>Both pictures are the same in every pixel.</h2>
      </div>
    );
  }
  const both = reasons.filter(({ kind }) => kind === "faint" || kind === "soft").length > 1;
  const act = (icon: ReactNode, label: string, run: () => void) => (
    <button type="button" className="button small" onClick={run}>
      {icon}
      {label}
    </button>
  );
  const count = (change: Partial<Settings>, label = t("Count them")) => act(<ListPlus size={17} aria-hidden="true" />, label, () => onSettings(change));
  return (
    <div className="none">
      <h2>Nothing counts as changed</h2>
      <ul data-user-content="">
        {reasons.map((reason) => (
          <li key={reason.kind}>
            <p>{reasonText(reason, shown.composed, background)}</p>
            {reason.kind === "faint" && !both ? count({ tolerance: 0 }) : null}
            {reason.kind === "soft" ? (both ? count({ tolerance: 0, ignoreSoft: false }, t("Count every difference")) : count({ ignoreSoft: false })) : null}
            {reason.kind === "zones" ? act(<SquareDashed size={17} aria-hidden="true" />, t("Show the zones"), onZones) : null}
            {reason.kind === "clear" ? act(<Contrast size={17} aria-hidden="true" />, background === "white" ? t("Compare on black") : t("Compare on white"), () => onSettings({ background: background === "white" ? "black" : "white" })) : null}
            {reason.kind === "moved" ? act(<Undo2 size={17} aria-hidden="true" />, t("Move it back"), onMoveBack) : null}
            {reason.kind === "smaller" ? <p>{t("Cut both to the part that matters, and that part is compared at full size.")}</p> : null}
            {reason.kind === "frames" ? <p>{t("Save the frames that matter as PNG, and compare those.")}</p> : null}
          </li>
        ))}
      </ul>
      {sizesText(shown.composed) ? <p data-user-content="">{sizesText(shown.composed)}</p> : null}
    </div>
  );
}
