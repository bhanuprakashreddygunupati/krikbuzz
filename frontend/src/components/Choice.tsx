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
          className="h-9 shrink-0 rounded-full border border-line px-4 font-bold text-soft transition-colors hover:text-ink aria-pressed:border-transparent aria-pressed:bg-live aria-pressed:text-ground aria-pressed:shadow-[0_10px_24px_-10px_color-mix(in_srgb,var(--color-live)_80%,transparent)]"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
