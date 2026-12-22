"use client";
import { useEffect, useState } from "react";
import type { Fields } from "./draw";

const start: Fields = { before: "#007fa8", after: "#d6006c", night: "#15151a", type: "system-ui, sans-serif" };

/** The colours and the typeface of the page for drawings on a canvas, kept in step with the theme. */
export function useFields(): Fields {
  const [fields, setFields] = useState(start);
  useEffect(() => {
    const read = () => {
      const style = getComputedStyle(document.documentElement);
      const value = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
      setFields({ before: value("--field-before", start.before), after: value("--field-after", start.after), night: value("--night", start.night), type: getComputedStyle(document.body).fontFamily || start.type });
    };
    read();
    const watcher = new MutationObserver(read);
    watcher.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "lang"] });
    // The marks are drawn again once the typeface has arrived.
    void document.fonts.ready.then(read);
    return () => watcher.disconnect();
  }, []);
  return fields;
}
