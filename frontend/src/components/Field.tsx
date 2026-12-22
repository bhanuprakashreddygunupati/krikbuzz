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
        className="h-11 w-full rounded-board border border-control bg-ground px-3 text-base aria-invalid:border-event"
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
