import { createContext, type ReactNode, useCallback, useContext, useState } from 'react';

type ShowToast = (text: string) => void;

const ToastContext = createContext<ShowToast>(() => undefined);
const VISIBLE_MS = 5000;

/** Short messages about things that happened while the fan was looking elsewhere. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const show = useCallback<ShowToast>((text) => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current.slice(-2), { id, text }]);
    setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), VISIBLE_MS);
  }, []);
  return (
    <ToastContext value={show}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 sm:bottom-6"
      >
        {toasts.map((toast) => (
          <p key={toast.id} className="animate-arrive rounded-board bg-ink px-4 py-2.5 font-medium text-ground">
            {toast.text}
          </p>
        ))}
      </div>
    </ToastContext>
  );
}

export const useToast = () => useContext(ToastContext);
