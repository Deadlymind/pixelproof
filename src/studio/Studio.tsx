"use client";
import { type MouseEvent, useLayoutEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { useCommands, useIntake } from "@/kit";
import { useLocale } from "@/use-locale";
import { Drops } from "./Drops";
import { fromField, imageEndings } from "./gather";
import type { Order } from "./Overview";
import { type Look, PairDesk } from "./PairDesk";
import { example, setWork } from "./samples";
import { SetDesk } from "./SetDesk";
import { useFolders } from "./Tools";
import { useDesk } from "./useDesk";
import { useSet } from "./useSet";
import "./studio.css";

/**
 * After a click the keys belong to the picture again: space shows the earlier
 * one, the arrows move it. Who works with the keyboard stays where they are.
 */
const toStage = (event: MouseEvent<HTMLDivElement>) => {
  const button = event.target instanceof Element ? event.target.closest("button") : null;
  if (!event.detail || !button || button.hasAttribute("popovertarget")) return;
  event.currentTarget.querySelector<HTMLElement>(".stage")?.focus({ preventScroll: true });
};

/** The workspace: one pair, or a whole set of them. */
export function Studio() {
  const language = useLocale();
  const desk = useDesk();
  const { work, ready, pair, add } = desk;
  const [look, setLook] = useState<Look>({ view: "split", split: 50, blend: 50, marks: true });
  const [order, setOrder] = useState<Order>({ filter: "all", by: "change" });
  /** The pairs as the overview showed them last, and how far down the page that was. */
  const [way, setWay] = useState<readonly string[]>([]);
  const left = useRef(0);
  const open = pair !== undefined;
  const before = useRef(open);
  useLayoutEffect(() => {
    if (before.current === open) return;
    before.current = open;
    window.scrollTo({ top: open ? 0 : left.current, behavior: "instant" });
  }, [open]);
  const outcomes = useSet(work.value, ready && !pair, language);
  const intake = useIntake({ accept: `${imageEndings},image/*`, multiple: true, dropText: "", onFiles: (files, how) => add(fromField(files), undefined, how === "sent" || how === "shared" || how === "opened" ? "outside" : undefined) });
  const { field, pickFolder } = useFolders(add);
  useCommands([
    { id: "open", title: t("Open pictures"), group: t("File"), keys: "mod+o", run: intake.pick, also: "choose upload" },
    { id: "folder-before", title: t("Folder with the earlier pictures"), group: t("File"), run: () => pickFolder("a") },
    { id: "folder-after", title: t("Folder with the later pictures"), group: t("File"), run: () => pickFolder("b") },
    { id: "new", title: t("New comparison"), group: t("File"), run: desk.clear, also: "reset clear empty" },
    { id: "example", title: t("Example pair"), group: t("File"), run: () => desk.load(example()), also: "sample restore" },
    { id: "example-set", title: t("Example with 24 pairs"), group: t("File"), run: () => desk.load(setWork()), also: "sample" },
    { id: "undo", title: t("Undo"), group: t("Edit"), keys: "mod+z", run: work.undo, when: work.canUndo },
    { id: "redo", title: t("Redo"), group: t("Edit"), keys: ["mod+shift+z", "mod+y"], run: work.redo, when: work.canRedo },
  ]);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: only a click of a pointer moves the focus
    // biome-ignore lint/a11y/noStaticElementInteractions: it only listens to the buttons inside of it
    <div className="studio" data-mode={pair ? "pair" : "set"} data-ready={ready || undefined} onClick={toStage}>
      <h1 className="unseen">Compare screenshots</h1>
      {pair ? (
        <PairDesk desk={desk} pair={pair} way={way} language={language} look={look} onLook={(change) => setLook((now) => ({ ...now, ...change }))} pick={intake.pick} pickFolder={pickFolder} />
      ) : (
        <SetDesk
          desk={desk}
          outcomes={outcomes}
          language={language}
          order={order}
          onOrder={(change) => setOrder((now) => ({ ...now, ...change }))}
          onOpen={(id, shown) => {
            left.current = window.scrollY;
            setWay(shown);
            desk.show(id);
          }}
          pick={intake.pick}
          pickFolder={pickFolder}
        />
      )}
      {intake.field}
      {field}
      {intake.dragging ? <Drops onFound={add} /> : null}
    </div>
  );
}
