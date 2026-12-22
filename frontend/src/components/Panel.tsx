import { ChevronDown } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';

interface Props {
  title: ReactNode;
  /** A control or a short fact on the right of the title. */
  aside?: ReactNode;
  /** Secondary panels can be folded away on tablets, where the side column is narrow. */
  secondary?: boolean;
  className?: string;
  children: ReactNode;
}

export function Panel({ title, aside, secondary = false, className = '', children }: Props) {
  const id = useId();
  const [open, setOpen] = useState(true);
  return (
    <section aria-labelledby={`${id}-title`} className={`min-w-0 rounded-board bg-panel ${className}`}>
      <div className="flex min-h-11 items-center gap-3 px-4 pt-2 pb-1">
        <h2 id={`${id}-title`} className="mr-auto text-[17px] font-bold font-stretch-semi-expanded">
          {title}
        </h2>
        {aside}
        {secondary && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={`${id}-body`}
            aria-label={open ? 'Hide this panel' : 'Show this panel'}
            onClick={() => setOpen(!open)}
            className="-mr-2 hidden size-9 place-items-center rounded-board text-soft hover:text-ink md:max-lg:grid"
          >
            <ChevronDown size={20} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>
      <div id={`${id}-body`} className={open ? '' : 'md:max-lg:hidden'}>
        {children}
      </div>
    </section>
  );
}
