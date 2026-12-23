interface Props<T extends string> {
  /** Says what is being chosen, for screen readers. */
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange(value: T): void;
}

/** A row of buttons of which one is active. */
export function Choice<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <div role="group" aria-label={label} className="strip no-scrollbar flex gap-1 overflow-x-auto">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="h-9 shrink-0 rounded-board px-3 font-medium text-soft transition-colors hover:text-ink aria-pressed:bg-raised aria-pressed:text-ink"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
