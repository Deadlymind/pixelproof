"use client";
import { useCallback, useSyncExternalStore } from "react";

/** Whether a media query applies. In the markup it is taken to be `first`. */
export function useMedia(query: string, first: boolean): boolean {
  const subscribe = useCallback(
    (follow: () => void) => {
      const list = matchMedia(query);
      list.addEventListener("change", follow);
      return () => list.removeEventListener("change", follow);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => matchMedia(query).matches,
    () => first,
  );
}
