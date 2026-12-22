"use client";
import { Braces, ClipboardCopy, Columns3, Download, FileCode, Table } from "lucide-react";
import { t } from "@/i18n";
import { SendMenu } from "@/kit";
import { Switch } from "@/ui/Switch";
import { Out } from "./Tools";
import type { Exports } from "./usePairOut";

/** The picture on screen as a file, and beside it every other way out for one pair. */
export function PairOut({ out, busy, marks, onMarks }: { out: Exports; busy: boolean; marks: boolean; onMarks: (on: boolean) => void }) {
  return (
    <Out
      label={t("Download PNG")}
      icon={<Download size={19} aria-hidden="true" />}
      ready={out.ready}
      busy={busy}
      run={out.view}
      items={[
        { id: "three", title: t("Before, after and difference"), more: t("One PNG, side by side"), icon: <Columns3 size={20} aria-hidden="true" />, run: out.three },
        { id: "report", title: t("Download report"), more: t("One HTML file that opens anywhere"), icon: <FileCode size={20} aria-hidden="true" />, run: out.report },
        { id: "json", title: t("Download data"), more: t("JSON with every area"), icon: <Braces size={20} aria-hidden="true" />, run: out.data },
        { id: "copy", title: t("Copy the picture"), icon: <ClipboardCopy size={20} aria-hidden="true" />, run: out.copyView },
        { id: "markdown", title: t("Copy as Markdown"), more: t("For a ticket or a pull request"), icon: <Table size={20} aria-hidden="true" />, run: out.table },
      ]}
    >
      {out.ready ? <SendMenu like={{ name: "picture.png", type: "image/png" }} className="menu-send" make={out.files} /> : null}
      <Switch label={t("Draw the marks into the file")} checked={marks} onChange={onMarks} />
    </Out>
  );
}
