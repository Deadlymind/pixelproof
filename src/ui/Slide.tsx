"use client";
import { type CSSProperties, useId, useState } from "react";

type Props = {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  /** Colours of the track on either side of the handle. */
  from?: string;
  to?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
};

/** A slider with a number field beside it. Typing takes effect as soon as it is a number in range. */
export function Slide({ label, value, min = 0, max = 100, step = 1, unit, from, to, disabled, onChange }: Props) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  const fit = (number: number) => Math.min(max, Math.max(min, Math.round(number / step) * step));
  const shown = String(Number(value.toFixed(2)));
  const style = { "--at": `${((value - min) / (max - min)) * 100}%`, "--from": from, "--to": to } as CSSProperties;
  return (
    <div className="slide">
      <label htmlFor={`${id}-range`}>{label}</label>
      <span className="slide-number">
        <input
          type="number"
          inputMode="decimal"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          value={typed ?? shown}
          onChange={(event) => {
            setTyped(event.target.value);
            const number = event.target.valueAsNumber;
            if (Number.isFinite(number) && number >= min && number <= max) onChange(number);
          }}
          onBlur={() => {
            const number = typed === null || !typed.trim() ? Number.NaN : Number(typed);
            if (Number.isFinite(number) && fit(number) !== value) onChange(fit(number));
            setTyped(null);
          }}
        />
        {unit ? <span aria-hidden="true">{unit}</span> : null}
      </span>
      <input id={`${id}-range`} type="range" min={min} max={max} step={step} value={value} disabled={disabled} style={style} onChange={(event) => onChange(event.target.valueAsNumber)} />
    </div>
  );
}
