import { Fragment } from "react";

/** The typeface draws a full stop and a colon like plus signs and a percent sign like a cross. Plain dots and the typeface of the text stand in for them. */
const markOf = (part: string) => (/^[.:]$/.test(part) ? <i data-mark={part} /> : /^\s$/.test(part) ? <i data-mark=" " /> : part === "%" ? <small data-mark="%">%</small> : part);

/**
 * The one large figure of a page. What it says is also said in words near it,
 * so it is not read out. No paragraph: those get more room between their lines
 * in Urdu.
 */
export function Figure({ text, unit, by = "engine", className = "" }: { text: string; unit?: string; by?: "engine" | "person"; className?: string }) {
  return (
    <div className={`figure ${className}`.trim()} data-by={by} aria-hidden="true" translate="no">
      {text.split(/([.:\s%])/).map((part, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the parts have no other name
        <Fragment key={index}>{markOf(part)}</Fragment>
      ))}
      {unit ? <small>{unit}</small> : null}
    </div>
  );
}
