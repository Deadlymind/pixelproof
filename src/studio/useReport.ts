"use client";
import { useRef } from "react";
import { t } from "@/i18n";
import { fileName, save, toast } from "@/kit";
import { reportPage } from "./exports";
import { messageOf } from "./prove";
import type { Work } from "./work";

/** Makes the HTML report and says how far it is. */
export function useReport(): { make: (work: Work, name: string) => void } {
  const busy = useRef(false);
  const make = (work: Work, name: string) => {
    if (busy.current) return;
    busy.current = true;
    const tell = (done: number, all: number) => toast(all > 1 ? t("Making the report: {done} of {all}", { done, all }) : t("Making the report"), { id: "report", duration: Number.POSITIVE_INFINITY });
    tell(0, work.pairs.length);
    reportPage(work, tell)
      .then((page) => save(page, fileName(`${name}-report`, "html")))
      .catch((error) => toast.error(t("The report could not be made."), { description: messageOf(error) }))
      .finally(() => {
        busy.current = false;
        toast.dismiss("report");
      });
  };
  return { make };
}
