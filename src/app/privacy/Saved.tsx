"use client";
import { useEffect, useRef, useState } from "react";
import { plural, t } from "@/i18n";
import { readableSize, toast } from "@/kit";
import { forgetAll, kept } from "@/studio/keep";
import { useLocale } from "@/use-locale";

type Kept = Awaited<ReturnType<typeof kept>>;

/** Says what the editor has stored in this browser, and clears it after a second question. */
export function Saved() {
  useLocale();
  const [found, setFound] = useState<Kept | "blocked" | null>(null);
  const [asking, setAsking] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const look = () =>
    kept()
      .then(setFound)
      .catch(() => setFound("blocked"));
  useEffect(() => {
    void look();
  }, []);
  // The question takes the place of the button, and the keyboard goes along.
  useEffect(() => {
    if (asking) box.current?.querySelector<HTMLElement>("button")?.focus();
  }, [asking]);

  const text = () => {
    if (!found) return t("Looking for saved work…");
    if (found === "blocked") return t("This browser does not let the page store anything, so nothing is saved.");
    if (found.pictures) return plural(found.pictures, "Saved now: {count} picture with its zones and settings, {size}.", "Saved now: {count} pictures with their zones and settings, {size}.", { size: readableSize(found.bytes) });
    return found.draft ? t("Saved now: the example and your settings, but no picture of yours.") : t("Nothing is saved in this browser now.");
  };
  const something = found !== null && found !== "blocked" && (found.pictures > 0 || found.draft);
  const clear = () => {
    setAsking(false);
    forgetAll()
      .then(() => toast.success(t("Saved work cleared")))
      .catch(() => toast.error(t("The saved work could not be cleared. Clear the data of this site in the settings of your browser.")))
      .finally(() => void look());
  };
  return (
    <div className="saved" ref={box} data-user-content="">
      <p role="status">{asking ? t("Clear it for good? This cannot be undone.") : text()}</p>
      {asking ? (
        <div>
          <button type="button" className="button main" onClick={clear}>
            {t("Clear saved work")}
          </button>
          <button type="button" className="button" onClick={() => setAsking(false)}>
            {t("Keep it")}
          </button>
        </div>
      ) : (
        <button type="button" className="button" disabled={!something} title={something ? undefined : t("There is nothing to clear.")} onClick={() => setAsking(true)}>
          {t("Clear saved work")}
        </button>
      )}
    </div>
  );
}
