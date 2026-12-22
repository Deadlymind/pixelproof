import type { ReactNode } from "react";

/** An on and off control with an optional line that explains it. */
export function Switch({ label, more, checked, onChange }: { label: string; more?: ReactNode; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="switch">
      <span>{label}</span>
      {/* Space turns the switch. It must not reach the shortcuts of the page, where it means something else. */}
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} onKeyDown={(event) => (event.key === " " ? event.stopPropagation() : undefined)} />
      {more ? <small>{more}</small> : null}
    </label>
  );
}
