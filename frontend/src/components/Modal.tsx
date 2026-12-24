import { X } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';

interface Props {
  /** The accessible name of the dialog. */
  title: string;
  onClose(): void;
  children: ReactNode;
}

/** A centred broadcast-styled popup. Escape and a click on the backdrop both close it. */
export function Modal({ title, onClose, children }: Props) {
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
      className="panel m-auto w-[min(94vw,32rem)] rounded-bowl border-azure/30 p-0 text-ink shadow-[0_40px_90px_-30px_rgba(0,8,30,0.95)] backdrop:bg-ground/80"
    >
      <div className="p-6">
        <div className="mb-3 flex items-start justify-between gap-4">
          <h2 className="text-xl font-extrabold font-stretch-semi-expanded">{title}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="-mt-1 -mr-2 grid size-9 shrink-0 place-items-center rounded-full text-soft hover:bg-raised/60 hover:text-ink"
          >
            <X size={19} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
