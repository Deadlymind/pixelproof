"use client";
import { useState } from "react";
import { t } from "@/i18n";
import { useCommands, useIntake } from "@/kit";
import { useLocale } from "@/use-locale";
import { Drops } from "./Drops";
import { fromField, imageEndings } from "./gather";
import { type Look, PairDesk } from "./PairDesk";
import { example, setWork } from "./samples";
import { SetDesk } from "./SetDesk";
import { useFolders } from "./Tools";
import { useDesk } from "./useDesk";
import { useSet } from "./useSet";
import "./studio.css";

/** The workspace: one pair, or a whole set of them. */
export function Studio() {
  const language = useLocale();
  const desk = useDesk();
  const { work, ready, pair, add } = desk;
  const [look, setLook] = useState<Look>({ view: "split", split: 50, blend: 50, marks: true });
  const outcomes = useSet(work.value, ready && !pair, language);
  const intake = useIntake({ accept: `${imageEndings},image/*`, multiple: true, dropText: "", onFiles: (files) => add(fromField(files)) });
  const { field, pickFolder } = useFolders(add);
  useCommands([
    { id: "open", title: t("Open pictures"), group: t("File"), keys: "mod+o", run: intake.pick, also: "choose upload" },
    { id: "folder-before", title: t("Folder with the earlier pictures"), group: t("File"), run: () => pickFolder("a") },
    { id: "folder-after", title: t("Folder with the later pictures"), group: t("File"), run: () => pickFolder("b") },
    { id: "example", title: t("Example pair"), group: t("File"), run: () => desk.load(example()), also: "sample restore" },
    { id: "example-set", title: t("Example with 24 pairs"), group: t("File"), run: () => desk.load(setWork()), also: "sample" },
    { id: "undo", title: t("Undo"), group: t("Edit"), keys: "mod+z", run: work.undo, when: work.canUndo },
    { id: "redo", title: t("Redo"), group: t("Edit"), keys: ["mod+shift+z", "mod+y"], run: work.redo, when: work.canRedo },
  ]);
  return (
    <div className="studio" data-mode={pair ? "pair" : "set"} data-ready={ready || undefined}>
      <h1 className="unseen">Compare screenshots</h1>
      {pair ? <PairDesk desk={desk} pair={pair} language={language} look={look} onLook={(change) => setLook((now) => ({ ...now, ...change }))} pick={intake.pick} pickFolder={pickFolder} /> : <SetDesk desk={desk} outcomes={outcomes} language={language} pick={intake.pick} pickFolder={pickFolder} />}
      {intake.field}
      {field}
      {intake.dragging ? <Drops onFound={add} /> : null}
    </div>
  );
}
