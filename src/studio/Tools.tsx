"use client";
import { ChevronDown, FilePlus2, FileText, FolderInput, FolderOpen, FolderOutput, Images, ImageUp, Redo2, Undo2 } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { t } from "@/i18n";
import { Menu, type MenuItem } from "@/ui/Menu";
import type { Side } from "../engine/match";
import { fromField, type Found } from "./gather";
import { example, setWork } from "./samples";
import type { Desk } from "./useDesk";

/** Undo, redo and everything that brings pictures in. */
export function Steps({ desk, pick, pickFolder }: { desk: Desk; pick: () => void; pickFolder: (side: Side) => void }) {
  const { undo, redo, canUndo, canRedo } = desk.work;
  return (
    <div className="steps">
      <button type="button" className="icon-button" aria-label="Undo" title={canUndo ? "Undo" : "Nothing to undo"} disabled={!canUndo} onClick={undo}>
        <Undo2 size={20} aria-hidden="true" />
      </button>
      <button type="button" className="icon-button" aria-label="Redo" title={canRedo ? "Redo" : "Nothing to redo"} disabled={!canRedo} onClick={redo}>
        <Redo2 size={20} aria-hidden="true" />
      </button>
      <Menu
        label="Open"
        className="icon-button open-button"
        button={
          <>
            <FolderOpen size={20} aria-hidden="true" /> <span>Open</span>
          </>
        }
        items={[
          { id: "files", title: t("Open pictures"), more: t("Two make a pair, more are matched by name."), icon: <ImageUp size={20} aria-hidden="true" />, run: pick },
          { id: "before", title: t("Folder with the earlier pictures"), icon: <FolderInput size={20} aria-hidden="true" />, run: () => pickFolder("a") },
          { id: "after", title: t("Folder with the later pictures"), icon: <FolderOutput size={20} aria-hidden="true" />, run: () => pickFolder("b") },
          { id: "new", title: t("New comparison"), more: t("With an empty table. Undo brings this one back."), icon: <FilePlus2 size={20} aria-hidden="true" />, run: desk.clear },
          { id: "example", title: t("Example pair"), icon: <FileText size={20} aria-hidden="true" />, run: () => desk.load(example()) },
          { id: "set", title: t("Example with 24 pairs"), icon: <Images size={20} aria-hidden="true" />, run: () => desk.load(setWork()) },
        ]}
      />
    </div>
  );
}

type OutProps = {
  label: string;
  icon: ReactNode;
  ready: boolean;
  /** Almost ready: the buttons look as they will in a moment. */
  busy?: boolean;
  run: () => void;
  items: readonly MenuItem[];
  children?: ReactNode;
};

/** The main export, always in the same corner, and the other ways out beside it. */
export function Out({ label, icon, ready, busy = false, run, items, children }: OutProps) {
  const idle = ready ? undefined : busy ? t("Comparing…") : t("There is nothing to download yet.");
  return (
    <div className="out" data-busy={busy || undefined}>
      <button type="button" className="button main" disabled={!ready} title={idle} onClick={run}>
        {icon}
        <span data-user-content="">{label}</span>
      </button>
      <Menu label="More ways to export" className="button main out-more" button={<ChevronDown size={20} aria-hidden="true" />} items={items} idle={idle}>
        {children}
      </Menu>
    </div>
  );
}

/** Hidden fields that ask for a whole folder. */
export function useFolders(onFound: (found: Found[], side: Side) => void): { field: ReactNode; pickFolder: (side: Side) => void } {
  const inputs = { a: useRef<HTMLInputElement>(null), b: useRef<HTMLInputElement>(null) };
  const field = (["a", "b"] as const).map((side) => (
    <input
      key={side}
      ref={inputs[side]}
      type="file"
      hidden
      multiple
      webkitdirectory=""
      data-folder={side}
      onChange={(event) => {
        const found = fromField([...(event.currentTarget.files ?? [])]);
        event.currentTarget.value = "";
        if (found.length) onFound(found, side);
      }}
    />
  ));
  return { field, pickFolder: (side) => inputs[side].current?.click() };
}
