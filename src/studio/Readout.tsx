"use client";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import type { Probe } from "../engine/bench";
import type { Point } from "./camera";
import { t } from "@/i18n";
import { Field } from "@/ui/Field";

const hex = (colour: readonly number[]): string => `#${colour.map((value) => value.toString(16).padStart(2, "0")).join("")}`.toUpperCase();

type Props = {
  spot: Point;
  /** At the top of the stage, because the pixel itself is near the bottom. */
  atTop: boolean;
  /** Follows the pointer until a pixel is picked. */
  pinned: boolean;
  probe: (x: number, y: number) => Promise<Probe | null>;
  size: { width: number; height: number };
  language: string;
  onSpot: (spot: Point) => void;
  onClose: () => void;
};

/** One pixel in numbers: where it is, its colour before and after, and how far these are apart. */
export function Readout({ spot, atTop, pinned, probe, size, language, onSpot, onClose }: Props) {
  const [found, setFound] = useState<Probe | null>(null);
  const { x, y } = spot;
  useEffect(() => {
    let active = true;
    void probe(x, y).then((answer) => {
      if (active) setFound(answer);
    });
    return () => {
      active = false;
    };
  }, [probe, x, y]);
  const colour = (side: "a" | "b") => (
    <span className="ink" data-side={side}>
      <i style={{ background: found ? hex(found[side]) : undefined }} />
      <span className="unseen">{side === "a" ? t("Before") : t("After")}</span>
      <code>{found ? hex(found[side]) : "#"}</code>
    </span>
  );
  return (
    <div className="readout over-stage" data-pinned={pinned || undefined} data-top={atTop || undefined} data-user-content="">
      {pinned ? (
        <>
          <Field label="X" value={x} min={0} max={size.width - 1} onChange={(value) => onSpot({ x: value, y })} />
          <Field label="Y" value={y} min={0} max={size.height - 1} onChange={(value) => onSpot({ x, y: value })} />
        </>
      ) : (
        <span className="readout-place">
          <span>X {x}</span> <span>Y {y}</span>
        </span>
      )}
      {colour("a")}
      {colour("b")}
      <span className="readout-gap">{found ? t("Difference {value}%", { value: found.distance.toLocaleString(language, { maximumFractionDigits: 1 }) }) : ""}</span>
      {pinned ? (
        <button type="button" className="icon-button" aria-label={t("Close")} title={t("Close")} onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
