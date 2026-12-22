"use client";
import type { Hint } from "../engine/bench";
import { plural, t } from "@/i18n";

/** "1 pixel lower and 3 pixels to the right" */
function placeText({ x, y }: { x: number; y: number }): string {
  const parts = [
    y ? plural(Math.abs(y), y > 0 ? "{count} pixel lower" : "{count} pixel higher", y > 0 ? "{count} pixels lower" : "{count} pixels higher") : "",
    x ? plural(Math.abs(x), x > 0 ? "{count} pixel to the right" : "{count} pixel to the left", x > 0 ? "{count} pixels to the right" : "{count} pixels to the left") : "",
  ].filter(Boolean);
  return parts.length > 1 ? t("The later picture sits {first} and {second}.", { first: parts[0], second: parts[1] }) : t("The later picture sits {first}.", { first: parts[0] ?? "" });
}

/** The engine has found out that the pictures only slipped, and offers to put them right. Stands above the picture, never on it. */
export function Notice({ hint, onAlign, onLeave }: { hint: Hint; onAlign: () => void; onLeave: () => void }) {
  const { shift, lining } = hint;
  if (!shift && !lining) return null;
  const rows = lining
    ? lining.added && lining.removed
      ? `${plural(lining.added, "The later picture has {count} new row.", "The later picture has {count} new rows.")} ${plural(lining.removed, "It lost {count} other.", "It lost {count} others.")} ${t("What is below them only moved.")}`
      : lining.added
        ? plural(lining.added, "The later picture has {count} new row. What is below it only moved.", "The later picture has {count} new rows. What is below them only moved.")
        : plural(lining.removed, "The later picture lost {count} row. What was below it only moved.", "The later picture lost {count} rows. What was below them only moved.")
    : "";
  return (
    <div className="word" data-user-content="">
      <p role="status">{shift ? placeText(shift) : rows}</p>
      <button type="button" className="button main small" onClick={onAlign}>
        {shift ? t("Align the pictures") : t("Line up the rows")}
      </button>
      <button type="button" className="button small" onClick={onLeave}>
        {t("Leave it")}
      </button>
    </div>
  );
}
