import { X } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';

interface Props {
  title: string;
  /** Tables and graphs get more room than a form. */
  wide?: boolean;
  onClose(): void;
  children: ReactNode;
}

/** A modal dialog. The browser keeps the focus inside and closes it on Escape. */
export function Dialog({ title, wide = false, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onPointerDown={(event) => event.target === event.currentTarget && onClose()}
      className={`panel m-auto rounded-bowl border-azure/30 ${wide ? 'w-[min(42rem,calc(100vw-2rem))]' : 'w-[min(26rem,calc(100vw-2rem))]'} text-ink shadow-[0_40px_90px_-30px_rgba(0,8,30,0.95)]`}
    >
      <div className="p-6">
        <div className="mb-1 flex items-start justify-between gap-4">
          <h2 className="text-2xl font-bold font-stretch-semi-expanded">{title}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="-mt-1 -mr-2 grid size-10 shrink-0 place-items-center rounded-board text-soft hover:text-ink"
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
