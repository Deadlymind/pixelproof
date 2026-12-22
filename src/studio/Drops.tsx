"use client";
import { type DragEvent, useEffect, useState } from "react";
import type { Side } from "../engine/match";
import { t } from "@/i18n";
import { type Found, fromDrop } from "./gather";

/** While files are over the page, each half of the window stands for one side. Several files are matched by name. */
export function Drops({ onFound }: { onFound: (found: Promise<Found[]>, side?: Side) => void }) {
  const [count, setCount] = useState(1);
  useEffect(() => {
    // Which files these are stays hidden until they are dropped, but not how many.
    const enter = (event: globalThis.DragEvent) => setCount(event.dataTransfer?.items.length || 1);
    window.addEventListener("dragenter", enter, true);
    return () => window.removeEventListener("dragenter", enter, true);
  }, []);
  const drop = (side?: Side) => (event: DragEvent) => {
    event.preventDefault();
    onFound(fromDrop(event.dataTransfer), side);
  };
  if (count > 1) {
    return (
      <div className="drops" onDrop={drop()} aria-hidden="true">
        <p>{t("Drop to match them by name")}</p>
      </div>
    );
  }
  return (
    <div className="drops" aria-hidden="true">
      <p data-side="a" onDrop={drop("a")}>
        {t("Drop here for before")}
      </p>
      <p data-side="b" onDrop={drop("b")}>
        {t("Drop here for after")}
      </p>
    </div>
  );
}
