/** A few options of which one holds: round, like everything that a person decides. */
export function Choice<Value extends string>({ legend, name, value, options, hidden, onChange }: { legend: string; name: string; value: Value; options: readonly { value: Value; label: string; title?: string }[]; hidden?: boolean; onChange: (value: Value) => void }) {
  return (
    <fieldset className="choice">
      <legend className={hidden ? "unseen" : undefined}>{legend}</legend>
      {options.map((option) => (
        <label key={option.value} title={option.title}>
          <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
