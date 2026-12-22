"use client";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { t } from "@/i18n";

/** Where a pair stands in its set, with the way to its neighbours and back to all of them. */
export function SetWay({ place, count, onTurn, onAll }: { place: number; count: number; onTurn: (direction: 1 | -1) => void; onAll: () => void }) {
  return (
    <div className="set-way">
      <button type="button" className="icon-button" aria-label="All pairs" title="All pairs" onClick={onAll}>
        <ArrowLeft size={20} aria-hidden="true" />
      </button>
      {count > 1 ? (
        <>
          <button type="button" className="icon-button" aria-label="Previous pair" title="Previous pair" onClick={() => onTurn(-1)}>
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <span data-user-content="">{place < 0 ? "" : t("{number} of {count}", { number: place + 1, count })}</span>
          <button type="button" className="icon-button" aria-label="Next pair" title="Next pair" onClick={() => onTurn(1)}>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </>
      ) : null}
    </div>
  );
}
