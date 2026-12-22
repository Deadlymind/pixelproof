"use client";
import { type RefObject, useEffect, useState } from "react";
import { Engine } from "@/engine/client";

/** True from the moment the element comes near the screen. */
export function useSeen(ref: RefObject<Element | null>, margin = "500px"): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current || seen) return;
    const watcher = new IntersectionObserver(([entry]) => (entry.isIntersecting ? setSeen(true) : undefined), { rootMargin: margin });
    watcher.observe(ref.current);
    return () => watcher.disconnect();
  }, [ref, seen, margin]);
  return seen;
}

/** An engine of its own for one part of the page, started when it is needed. */
export function useEngine(wanted: boolean): Engine | null {
  const [engine, setEngine] = useState<Engine | null>(null);
  useEffect(() => {
    if (!wanted) return;
    const made = new Engine();
    setEngine(made);
    return () => {
      made.close();
      setEngine(null);
    };
  }, [wanted]);
  return engine;
}
