import { Send } from 'lucide-react';
import { type FormEvent, type ReactNode, useId, useState } from 'react';

interface Props {
  label: string;
  placeholder: string;
  maxLength: number;
  /** What to call the button for screen readers. */
  action: string;
  error?: string | null;
  disabled?: boolean;
  /** Extra controls between the text box and the send button, such as the microphone. */
  aside?: ReactNode;
  /** Resolves to true when the text was accepted. Otherwise it stays in the box, so nothing has to be typed again. */
  onSend(text: string): Promise<boolean>;
}

/** One line of text with a send button. */
export function Composer({ label, placeholder, maxLength, action, error, disabled = false, aside, onSend }: Props) {
  const id = useId();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const left = maxLength - text.length;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const message = text.trim();
    if (!message || busy || disabled) {
      return;
    }
    setBusy(true);
    if (await onSend(message)) {
      setText('');
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="border-t border-line p-3">
      <div className="flex gap-2">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <input
          id={id}
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={maxLength}
          placeholder={placeholder}
          autoComplete="off"
          enterKeyHint="send"
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-11 min-w-0 flex-1 rounded-board border border-control/60 bg-ground/70 px-3 text-base shadow-[0_1px_0_color-mix(in_srgb,var(--color-ink)_6%,transparent)_inset] outline-none transition-colors focus:border-live focus:shadow-[0_0_18px_-4px_color-mix(in_srgb,var(--color-live)_55%,transparent)] placeholder:text-soft"
        />
        {aside}
        <button
          type="submit"
          aria-label={action}
          disabled={busy || disabled || !text.trim()}
          className="grid h-11 w-12 shrink-0 place-items-center rounded-board bg-live text-ground shadow-[0_10px_22px_-10px_color-mix(in_srgb,var(--color-live)75%,transparent)] transition-colors enabled:hover:bg-ink disabled:bg-raised disabled:text-soft disabled:shadow-none"
        >
          <Send size={20} aria-hidden />
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-2 text-event">
          {error}
        </p>
      )}
      {left <= 40 && <p className="mt-1 text-right text-sm text-soft tabular-nums">{left} left</p>}
    </form>
  );
}
