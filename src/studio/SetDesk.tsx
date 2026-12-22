"use client";
// Many pairs on the table: all of them at a glance, and one report for them.
import { Braces, FileCode, Table } from "lucide-react";
import type { Side } from "../engine/match";
import { plural, t } from "@/i18n";
import { copy, fileName, save, useCommands } from "@/kit";
import { setTitle, tableWords } from "./exports";
import { type Order, Overview } from "./Overview";
import { markdown, type Measured, setRecord } from "./report";
import { Out, Steps } from "./Tools";
import type { Desk } from "./useDesk";
import { useReport } from "./useReport";
import type { Outcomes } from "./useSet";
import { isWhole, pairUp } from "./work";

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
    return outcome?.state === "done" ? [{ pair, result: outcome.result }] : [];
  });
  const ready = all > 0 && done >= all;
  const name = t("comparison");
  const makeReport = () => report.make(work.value, name);
  const downloadData = () => {
    const broken = whole.filter(({ id }) => of.get(id)?.state === "broken").map((pair) => pair.name);
    save(new Blob([`${JSON.stringify(setRecord(measured, { broken, loose: loose.map(({ path }) => path) }, settings), null, 2)}\n`], { type: "application/json" }), fileName(name, "json"));
  };
  const copyTable = () => {
    const changed = measured.filter(({ result }) => result.changed).length;
    const same = measured.length - changed;
    void copy(markdown(measured, { title: setTitle(changed, measured.length), columns: tableWords().columns, same: plural(same, "{count} picture stayed the same.", "{count} pictures stayed the same.") }, language), t("Copied as Markdown"));
  };
  useCommands([
    { id: "report", title: t("Download report"), group: t("File"), keys: "mod+s", run: makeReport, when: ready, also: "html save export" },
    { id: "json", title: t("Download data"), group: t("File"), run: downloadData, when: ready, also: "json" },
    { id: "markdown", title: t("Copy as Markdown"), group: t("File"), run: copyTable, when: ready },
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
      <Overview
        work={work.value}
        outcomes={outcomes}
        language={language}
        order={order}
        onOrder={onOrder}
        onOpen={onOpen}
        onTolerance={(tolerance) => work.set((now) => ({ ...now, settings: { ...now.settings, tolerance } }), "tolerance")}
        onPairUp={(first, second) => work.set((now) => pairUp(now, first.id, second.id))}
        pick={pick}
        pickFolder={pickFolder}
      />
    </>
  );
}
