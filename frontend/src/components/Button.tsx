import type { ComponentProps } from 'react';

const LOOKS = {
  primary:
    'bg-live text-ground shadow-[0_10px_24px_-10px_color-mix(in_srgb,var(--color-live)70%,transparent)] enabled:hover:bg-ink enabled:hover:shadow-[0_12px_28px_-10px_color-mix(in_srgb,var(--color-ink)55%,transparent)]',
  quiet:
    'bg-raised/70 text-ink ring-1 ring-control/30 enabled:hover:bg-plate enabled:hover:ring-control/60',
};

export function Button({ look = 'primary', className = '', ...props }: ComponentProps<'button'> & { look?: keyof typeof LOOKS }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-board px-4 font-bold whitespace-nowrap transition-colors disabled:opacity-50 ${LOOKS[look]} ${className}`}
    />
  );
}
