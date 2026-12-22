"use client";
import { useId, useState } from "react";

type Props = { label: string; value: number; min?: number; max?: number; unit?: string; disabled?: boolean; onChange: (value: number) => void };

/** A small field for a whole number. What is typed counts as soon as it is a number in range. */
export function Field({ label, value, min = -99_999, max = 99_999, unit, disabled, onChange }: Props) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <span className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        disabled={disabled}
        value={typed ?? value}
        onChange={(event) => {
          setTyped(event.target.value);
          const number = event.target.valueAsNumber;
          if (Number.isInteger(number) && number >= min && number <= max) onChange(number);
        }}
        onBlur={() => setTyped(null)}
      />
      {unit ? <span aria-hidden="true">{unit}</span> : null}
    </span>
  );
}
