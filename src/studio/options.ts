import type { CompareOptions } from "../engine/compare";
import { onCopy } from "../engine/ruler";
import type { Laying } from "./compose";
import type { Settings, Zone } from "./work";

/** What the engine is asked for. Zones and distances are kept in pixels of the files, and the engine sees the copies. */
export const optionsOf = ({ tolerance, measure, ignoreSoft, join }: Settings, zones: readonly Zone[], { frame, ruler: { scale } }: Pick<Laying, "frame" | "ruler">): CompareOptions => ({
  tolerance,
  measure,
  ignoreSoft,
  join: Math.max(1, Math.round(join * scale)),
  zones: zones.map(({ box }) => onCopy(box, scale)),
  outside: frame.outside,
  added: frame.added,
});
