"use client";
import { ImageUp } from "lucide-react";
import { isSet, type Work } from "./work";

/** How to begin. Stands above the picture for as long as an example, or nothing at all, is on the table. */
export function Begin({ work, pick }: { work: Work; pick: () => void }) {
  if (!work.sample && work.pairs.some(({ a, b }) => a || b)) return null;
  return (
    <div className="word begin">
      <p>
        {work.sample ? <span>This is an example.</span> : <span className="by-finger">You can choose both at once.</span>} <span className="by-mouse">{isSet(work) ? "Drop your two folders here." : "Drop your two pictures here."}</span>
      </p>
      <button type="button" className="button main small" onClick={pick}>
        <ImageUp size={18} aria-hidden="true" />
        Open pictures
      </button>
    </div>
  );
}
