"use client";
// Everything that one pair can leave the workspace as.
import { t } from "@/i18n";
import { copy, fileName, save } from "@/kit";
import { percent } from "../engine/compare";
import type { Fields } from "./draw";
import { tableWords, triptych, viewPicture } from "./exports";
import { markdown, record } from "./report";
import { attempt, Told } from "./told";
import type { Shown } from "./useProof";
import { useReport } from "./useReport";
import { type Found, isFound, type View } from "./views";
import type { Pair, Work } from "./work";

type Props = {
  work: Work;
  pair: Pair;
  shown: Shown | null;
  view: View;
  /** From 0 to 1, for Split and Blend. */
  share: number;
  marks: boolean;
  fields: Fields;
  language: string;
  /** What is on screen, painted for another view. */
  paint: (view: Found) => Promise<Shown | null>;
};
export type Exports = {
  ready: boolean;
  /** The picture as it is on screen, in full size. */
  view: () => void;
  copyView: () => void;
  files: () => Promise<File[]>;
  /** Before, after and difference in one picture. */
  three: () => void;
  report: () => void;
  data: () => void;
  table: () => void;
};

export function usePairOut({ work, pair, shown, view, share, marks, fields, language, paint }: Props): Exports {
  const report = useReport();
  const nameFor = (kind: string, ending: string) => fileName(`${pair.name}-${kind}`, ending);
  /** Everything goes out as it was compared, even while the next comparison is on its way. */
  const compared = (from: Shown): Pair => ({ ...pair, align: from.composed.align, zones: from.zones });
  const picture = async () => {
    // Right after a change of the view the engine may still be painting it.
    const ready = isFound(view) ? await paint(view) : shown;
    if (!ready) throw new Told(t("There is nothing to download yet."));
    return viewPicture(ready, view, share, marks, fields, compared(ready));
  };
  return {
    ready: shown !== null,
    view: () => attempt(async () => save(await picture(), nameFor(view, "png"))),
    copyView: () => void copy(picture(), t("Copied the picture")),
    files: async () => [new File([await picture()], nameFor(view, "png"), { type: "image/png" })],
    three: () =>
      attempt(async () => {
        const painted = await paint("difference");
        if (painted) save(await triptych(painted, marks, fields, compared(painted)), nameFor("before-after-difference", "png"));
      }),
    report: () => report.make({ ...work, pairs: [pair], loose: [] }, pair.name),
    data: () => {
      if (!shown) return;
      const { result, composed, settings } = shown;
      save(new Blob([`${JSON.stringify(record({ pair: compared(shown), result, composed }, settings), null, 2)}\n`], { type: "application/json" }), nameFor("comparison", "json"));
    },
    table: () => {
      if (!shown) return;
      const { result } = shown;
      const { columns, row } = tableWords();
      void copy(markdown([{ pair, result }], { title: row(pair.name, percent(result.changed, result.compared, language)), columns, same: "" }, language), t("Copied as Markdown"));
    },
  };
}
