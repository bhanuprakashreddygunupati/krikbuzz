import { type FormEvent, useState } from 'react';
import { ApiError, api } from '../services/api';
import { session } from '../services/session';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { Field } from './Field';

interface Props {
  /** Why the fan is asked, when they wanted to do something that needs an account. */
  reason: string | undefined;
  onSignedIn(): void;
  onClose(): void;
}

export function SignInDialog({ reason, onSignedIn, onClose }: Props) {
  const [isNew, setNew] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '');
    setBusy(true);
    setError(null);
    try {
      session.set(
        await (isNew
          ? api.signUp(text('name').trim(), text('email').trim(), text('password'))
          : api.logIn(text('email').trim(), text('password'))),
      );
      onSignedIn();
    } catch (problem) {
      setError(problem as ApiError);
      setBusy(false);
    }
  }

  const hasFieldErrors = error !== null && Object.keys(error.fields).length > 0;
  return (
    <Dialog title={isNew ? 'Create your account' : 'Sign in'} onClose={onClose}>
      <p className="mb-5 text-soft">{reason ?? 'Predict overs, chat with other fans and ask about the match.'}</p>
      <form onSubmit={submit} noValidate className="grid gap-4">
        {isNew && <Field label="Name" name="name" autoComplete="nickname" autoFocus error={error?.fields.name} />}
        <Field
          key={isNew ? 'new' : 'known'}
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          autoFocus={!isNew}
          error={error?.fields.email}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete={isNew ? 'new-password' : 'current-password'}
          error={error?.fields.password}
        />
        {error && !hasFieldErrors && (
          <p role="alert" className="text-event">
            {error.message}
          </p>
        )}
        <Button type="submit" disabled={busy} className="h-11">
          {isNew ? 'Create account' : 'Sign in'}
        </Button>
      </form>
      <p className="mt-5 text-soft">
        {isNew ? 'Already have an account?' : 'New to Krikbuzz?'}{' '}
        <button
          type="button"
          onClick={() => {
            setNew(!isNew);
            setError(null);
          }}
          className="font-bold text-ink underline underline-offset-4"
        >
          {isNew ? 'Sign in' : 'Create an account'}
        </button>
      </p>
    </Dialog>
  );
}
