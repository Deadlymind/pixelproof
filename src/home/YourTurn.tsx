"use client";
import { ImageUp } from "lucide-react";
import { useEffect } from "react";
import { t } from "@/i18n";
import { toast, useIntake } from "@/kit";
import { type Found, fromDrop, fromField, hasFolder, imageEndings } from "@/studio/gather";
import { leave } from "@/studio/inbox";
import { useLocale } from "@/use-locale";

/** Takes pictures anywhere on the home page and carries them over to the editor. */
export function YourTurn() {
  useLocale();
  const open = (found: Found[]) => {
    if (!found.length) {
      toast.error(t("There are no pictures in that folder."));
      return;
    }
    leave(found)
      .then(() => {
        location.href = "/editor/?inbox=1";
      })
      .catch(() => toast.error(t("This browser does not let the page keep files."), { description: t("Open the editor and drop the pictures there.") }));
  };
  const intake = useIntake({ accept: imageEndings, multiple: true, dropText: t("Drop to compare them"), onFiles: (files) => open(fromField(files)) });
  useEffect(() => {
    // Folders arrive as entries, which only live as long as the event.
    const drop = (event: DragEvent) => {
      if (!event.dataTransfer || !hasFolder(event.dataTransfer)) return;
      event.preventDefault();
      void fromDrop(event.dataTransfer).then(open);
    };
    window.addEventListener("drop", drop, true);
    return () => window.removeEventListener("drop", drop, true);
  });
  return (
    <section className="turn yours">
      {intake.field}
      <h2>Your turn</h2>
      <p className="by-mouse">Drop two screenshots anywhere on this page, or two whole folders. They stay in this browser.</p>
      <p className="by-finger">Choose two screenshots of the same page. They stay in this browser.</p>
      <button type="button" className="button main" onClick={intake.pick}>
        <ImageUp size={19} aria-hidden="true" />
        Choose screenshots
      </button>
    </section>
  );
}
