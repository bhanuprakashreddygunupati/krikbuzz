import { type ComponentProps, useId } from 'react';

export function Field({ label, error, ...input }: ComponentProps<'input'> & { label: string; error?: string | undefined }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="h-11 w-full rounded-board border border-control/60 bg-ground/70 px-3 text-base shadow-[0_1px_0_color-mix(in_srgb,var(--color-ink)_6%,transparent)_inset] transition-colors outline-none focus:border-live focus:shadow-[0_0_18px_-4px_color-mix(in_srgb,var(--color-live)_55%,transparent)] aria-invalid:border-event"
        {...input}
      />
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-event">
          {error}
        </p>
      )}
    </div>
  );
}
