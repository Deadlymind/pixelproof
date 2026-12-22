import type { ReactNode } from "react";

/** An on and off control with an optional line that explains it. */
export function Switch({ label, more, checked, onChange }: { label: string; more?: ReactNode; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="switch">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {more ? <small>{more}</small> : null}
    </label>
  );
}
