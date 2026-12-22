import type { ComponentProps } from 'react';

const LOOKS = {
  primary: 'bg-live text-ground enabled:hover:bg-ink',
  quiet: 'bg-raised text-ink enabled:hover:bg-plate',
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
