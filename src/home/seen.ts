"use client";
import { type RefObject, useEffect, useState } from "react";
import { Engine } from "@/engine/client";

/** True from the moment the element is on the screen. */
function useSeen(ref: RefObject<Element | null>, margin = "0px"): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current || seen) return;
    const watcher = new IntersectionObserver((entries) => (entries.some((entry) => entry.isIntersecting) ? setSeen(true) : undefined), { rootMargin: margin });
    watcher.observe(ref.current);
    return () => watcher.disconnect();
  }, [ref, seen, margin]);
  return seen;
}

/** True as soon as the element comes near, or when the browser has nothing better to do. */
export function useReady(ref: RefObject<Element | null>): boolean {
  const near = useSeen(ref, "600px");
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!("requestIdleCallback" in window)) return;
    const wait = window.requestIdleCallback(() => setIdle(true), { timeout: 5000 });
    return () => window.cancelIdleCallback(wait);
  }, []);
  return near || idle;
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
