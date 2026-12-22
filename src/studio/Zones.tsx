"use client";
import { Copy, SquareDashed, Trash2 } from "lucide-react";
import type { Box } from "../engine/diff";
import { plural, t } from "@/i18n";
import { Field } from "@/ui/Field";
import type { Zone } from "./work";

type Props = {
  zones: readonly Zone[];
  /** Changed pixels that each zone leaves out. */
  hidden: readonly number[];
  chosen: string | null;
  drawing: boolean;
  /** Pairs in the set, 1 for a single pair. */
  pairs: number;
  language: string;
  onChoose: (id: string) => void;
  onDraw: () => void;
  onBox: (id: string, box: Box) => void;
  onRemove: (id: string) => void;
  onEverywhere: (zone: Zone) => void;
};

/** The zones that do not count, with their places in numbers. */
export function Zones({ zones, hidden, chosen, drawing, pairs, language, onChoose, onDraw, onBox, onRemove, onEverywhere }: Props) {
  return (
    <>
      <div className="zones-head">
        {zones.length ? null : <p>Cover a clock, an avatar or an advert, and it no longer counts. Zones are saved with the pair.</p>}
        <button type="button" className="button small" aria-pressed={drawing} onClick={onDraw}>
          <SquareDashed size={17} aria-hidden="true" />
          {drawing ? "Drag across the picture" : "Draw a zone"}
        </button>
      </div>
      <ol className="zone-list" data-user-content="">
        {zones.map((zone, index) => {
          const { box } = zone;
          const change = (part: Partial<Box>) => onBox(zone.id, { ...box, ...part });
          return (
            <li key={zone.id} data-on={zone.id === chosen || undefined}>
              <button type="button" className="zone-name" aria-pressed={zone.id === chosen} onClick={() => onChoose(zone.id)}>
                <strong>{t("Zone {number}", { number: index + 1 })}</strong>
                <small>{plural(hidden[index] ?? 0, "{total} changed pixel ignored", "{total} changed pixels ignored", { total: (hidden[index] ?? 0).toLocaleString(language) })}</small>
              </button>
              {pairs > 1 ? (
                <button type="button" className="icon-button" aria-label={plural(pairs, "Use zone {number} on {count} pair", "Use zone {number} on all {count} pairs", { number: index + 1 })} title={plural(pairs, "Use zone {number} on {count} pair", "Use zone {number} on all {count} pairs", { number: index + 1 })} onClick={() => onEverywhere(zone)}>
                  <Copy size={18} aria-hidden="true" />
                </button>
              ) : null}
              <button type="button" className="icon-button" aria-label={t("Remove zone {number}", { number: index + 1 })} title={t("Remove zone {number}", { number: index + 1 })} onClick={() => onRemove(zone.id)}>
                <Trash2 size={18} aria-hidden="true" />
              </button>
              <div className="numbers">
                <Field label={t("Left")} value={box.x} onChange={(x) => change({ x })} />
                <Field label={t("Top")} value={box.y} onChange={(y) => change({ y })} />
                <Field label={t("Width")} value={box.w} min={1} onChange={(w) => change({ w })} />
                <Field label={t("Height")} value={box.h} min={1} onChange={(h) => change({ h })} />
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}
