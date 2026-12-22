"use client";
import type { KeyboardEvent, ReactNode } from "react";

export type Tab<Name extends string> = { name: Name; label: string; count?: number; icon: ReactNode };

/** A row of tabs. The arrow keys go from one to the next; `open` says whether the panel can be seen at all. */
export function Tabs<Name extends string>({ label, tabs, chosen, open, panel, onChoose }: { label: string; tabs: readonly Tab<Name>[]; chosen: Name; open: boolean; panel: string; onChoose: (name: Name) => void }) {
  const press = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const way = document.documentElement.dir === "rtl" ? -step : step;
    const next = tabs[(tabs.findIndex(({ name }) => name === chosen) + way + tabs.length) % tabs.length];
    event.currentTarget.querySelector<HTMLElement>(`[data-tab="${next.name}"]`)?.focus();
    onChoose(next.name);
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: there is no element for tabs
    <div role="tablist" aria-label={label} className="tabs" onKeyDown={press}>
      {tabs.map(({ name, label: text, count, icon }) => (
        <button key={name} type="button" role="tab" data-tab={name} aria-selected={name === chosen} aria-expanded={name === chosen && open} aria-controls={panel} tabIndex={name === chosen ? 0 : -1} onClick={() => onChoose(name)}>
          {icon}
          <span>{text}</span>
          {count ? <b data-user-content="">{count}</b> : null}
        </button>
      ))}
    </div>
  );
}
