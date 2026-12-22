"use client";
// Many pairs on the table: all of them at a glance, and one report for them.
import { Braces, FileCode, Table } from "lucide-react";
import type { Side } from "../engine/match";
import { plural, t } from "@/i18n";
import { copy, fileName, save, toast, useCommands } from "@/kit";
import { Begin } from "./Begin";
import { nameIn } from "./names";
import { type Order, Overview } from "./Overview";
import { markdown, type Measured, setRecord } from "./report";
import { Out, Steps } from "./Tools";
import type { Desk } from "./useDesk";
import { useReport } from "./useReport";
import type { Outcomes } from "./useSet";
import { changePair, isWhole, type Pair, pairUp, removePair, separate, swap, swapAll, type Work } from "./work";

type Props = {
  desk: Desk;
  outcomes: Outcomes;
  language: string;
  order: Order;
  onOrder: (change: Partial<Order>) => void;
  /** Opens a pair; `shown` are all pairs in the order they are in now. */
  onOpen: (id: string, shown: readonly string[]) => void;
  pick: () => void;
  pickFolder: (side: Side) => void;
};

export function SetDesk({ desk, outcomes, language, order, onOrder, onOpen, pick, pickFolder }: Props) {
  const { work } = desk;
  const { pairs, loose, settings } = work.value;
  const { of, done, all } = outcomes;
  const report = useReport();
  const whole = pairs.filter(isWhole);
  const measured = whole.flatMap((pair): Measured[] => {
    const outcome = of.get(pair.id);
    return outcome?.state === "done" ? [{ ...outcome, pair }] : [];
  });
  const ready = all > 0 && done >= all;
  const name = t("comparison");
  const makeReport = () => report.make(work.value, name);
  const downloadData = () => {
    const broken = whole.filter(({ id }) => of.get(id)?.state === "broken").map((pair) => pair.name);
    save(new Blob([`${JSON.stringify(setRecord(measured, { broken, loose: loose.map(({ path }) => path) }, settings), null, 2)}\n`], { type: "application/json" }), fileName(name, "json"));
  };
  const copyTable = () => void copy(markdown(measured, settings), t("Copied as Markdown"));
  /** Does something with a whole pair and offers the way back. */
  const act = (change: (now: Work) => Work, said: string) => {
    work.set(change);
    toast(said, { action: { label: t("Undo"), onClick: work.undo } });
  };
  const turnAll = () => act(swapAll, t("Before and after changed places in every pair."));
  useCommands([
    { id: "report", title: t("Download report"), group: t("File"), keys: ["r", "mod+s"], run: makeReport, when: ready, also: "html save export" },
    { id: "json", title: t("Download data"), group: t("File"), keys: "d", run: downloadData, when: ready, also: "json" },
    { id: "markdown", title: t("Copy as Markdown"), group: t("File"), run: copyTable, when: ready },
    { id: "swap", title: t("Swap before and after in all pairs"), group: t("Pair"), keys: "s", run: turnAll, when: whole.length > 0, also: "images reverse" },
  ]);
  return (
    <>
      <div className="tools">
        <strong className="set-name" data-user-content="">{pairs.length ? plural(pairs.length, "{count} pair", "{count} pairs") : t("No pairs yet")}</strong>
        <Steps desk={desk} pick={pick} pickFolder={pickFolder} />
        <Out
          label={t("Download report")}
          icon={<FileCode size={19} aria-hidden="true" />}
          ready={ready}
          run={makeReport}
          items={[
            { id: "json", title: t("Download data"), more: t("JSON with every pair and its areas"), icon: <Braces size={20} aria-hidden="true" />, run: downloadData },
            { id: "markdown", title: t("Copy as Markdown"), more: t("For a ticket or a pull request"), icon: <Table size={20} aria-hidden="true" />, run: copyTable },
          ]}
        />
      </div>
      <Begin work={work.value} pick={pick} />
      <Overview
        work={work.value}
        outcomes={outcomes}
        language={language}
        order={order}
        onOrder={onOrder}
        onOpen={onOpen}
        onTolerance={(tolerance) => work.set((now) => ({ ...now, settings: { ...now.settings, tolerance } }), "tolerance")}
        onPairUp={(first, second) => work.set((now) => pairUp(now, first.id, second.id))}
        onSwap={({ id }: Pair) => work.set((now) => changePair(now, id, swap))}
        onSwapAll={turnAll}
        onSeparate={(pair) => act((now) => separate(now, pair.id), t("The two pictures of {name} are without a partner now.", { name: nameIn(pair.name) }))}
        onRemove={(pair) => act((now) => removePair(now, pair.id), t("{name} was removed.", { name: nameIn(pair.name) }))}
        pick={pick}
        pickFolder={pickFolder}
      />
    </>
  );
}
