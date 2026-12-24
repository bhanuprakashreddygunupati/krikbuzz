import { type FormEvent, useState } from 'react';
import { ApiError, api } from '../services/api';
import { COUNTRIES } from '../services/countries';
import { session } from '../services/session';
import type { AuthOutcome, VerificationDelivery } from '../services/types';
import { Button } from './Button';
import { Brand } from './Brand';
import { Dialog } from './Dialog';
import { Field } from './Field';

interface Props {
  /** Why the fan is asked, when they wanted to do something that needs an account. */
  reason: string | undefined;
  onSignedIn(): void;
  onClose(): void;
}

interface Pending {
  email: string;
  sentTo: { email: string; mobile: string };
  delivery: VerificationDelivery | null;
}

/**
 * Three screens in one dialog: the details, the two verification messages, and then the fan is in. A sign-up is only
 * complete once both the email code and the mobile code have come back — that is also where the fan's home country
 * comes from, which decides whose side they are on by default.
 */
export function SignInDialog({ reason, onSignedIn, onClose }: Props) {
  const [isNew, setNew] = useState(true);
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);

  async function submitDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '');
    setBusy(true);
    setError(null);
    try {
      const outcome: AuthOutcome = isNew
        ? await api.signUp({
            name: text('name').trim(),
            email: text('email').trim(),
            password: text('password'),
            dialCode: COUNTRIES.find((each) => each.iso === text('country'))?.dial ?? '+91',
            mobile: text('mobile').replace(/\D/g, ''),
            country: text('country'),
          })
        : await api.logIn(text('email').trim(), text('password'));
      if (outcome.status === 'SIGNED_IN') {
        session.set({ token: outcome.token!, user: outcome.user });
        onSignedIn();
        return;
      }
      setPending({ email: outcome.sentTo!.email, sentTo: outcome.sentTo!, delivery: outcome.delivery ?? null });
      setBusy(false);
    } catch (problem) {
      setError(problem as ApiError);
      setBusy(false);
    }
  }

  async function submitCodes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const outcome = await api.verify(
        pending!.email,
        String(form.get('emailCode') ?? ''),
        String(form.get('mobileCode') ?? ''),
      );
      session.set({ token: outcome.token!, user: outcome.user });
      onSignedIn();
    } catch (problem) {
      setError(problem as ApiError);
      setBusy(false);
    }
  }

  async function sendAgain() {
    setBusy(true);
    setError(null);
    try {
      const outcome = await api.resend(pending!.email);
      setPending({ email: outcome.sentTo!.email, sentTo: outcome.sentTo!, delivery: outcome.delivery ?? null });
    } catch (problem) {
      setError(problem as ApiError);
    }
    setBusy(false);
  }

  const hasFieldErrors = error !== null && Object.keys(error.fields).length > 0;
  return (
    <Dialog title={pending ? 'Check your messages' : isNew ? 'Create your account' : 'Sign in'} onClose={onClose}>
      <p className="mb-4 flex justify-center">
        <Brand link={false} size="text-xl" />
      </p>
      {!pending && (
        <p className="mb-5 text-soft">
          {reason ?? (isNew ? 'Join the stands: predict overs, chat with other fans and ask about the match.' : 'Sign in to continue your cricket journey.')}
        </p>
      )}
      {pending ? (
        <form onSubmit={submitCodes} noValidate className="grid gap-4">
          <p className="text-soft">
            We sent a verification link and a six-digit code to <span className="font-bold text-ink">{pending.sentTo.email}</span>{' '}
            and to <span className="font-bold text-ink">{pending.sentTo.mobile}</span>. Enter both codes to open your
            account.
          </p>
          {pending.delivery && (
            <div data-testid="demo-delivery" className="rounded-board border border-dashed border-control bg-ground/60 p-3 text-sm text-soft">
              <p className="font-bold text-ink">Demo delivery</p>
              <p>
                No mail or SMS gateway is connected here, so the messages are shown in place: email code{' '}
                <span className="font-bold text-ink tabular-nums">{pending.delivery.emailCode}</span>, mobile code{' '}
                <span className="font-bold text-ink tabular-nums">{pending.delivery.mobileCode}</span>. The links in the
                messages work too.
              </p>
            </div>
          )}
          <Field label="Code from your email" name="emailCode" inputMode="numeric" autoComplete="one-time-code" autoFocus
            error={error?.fields.emailCode} />
          <Field label="Code from your mobile" name="mobileCode" inputMode="numeric" autoComplete="one-time-code"
            error={error?.fields.mobileCode} />
          {error && !hasFieldErrors && (
            <p role="alert" className="text-event">
              {error.message}
            </p>
          )}
          <Button type="submit" disabled={busy} className="h-11">
            Verify and continue
          </Button>
          <button type="button" onClick={() => void sendAgain()} disabled={busy} className="text-soft underline underline-offset-4 hover:text-ink">
            Send the codes again
          </button>
        </form>
      ) : (
        <form onSubmit={submitDetails} noValidate className="grid gap-4">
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
          {isNew && (
            <div>
              <label htmlFor="sign-in-country" className="mb-1 block font-medium">
                Mobile number
              </label>
              <div className="flex gap-2">
                <select
                  id="sign-in-country"
                  name="country"
                  defaultValue="IN"
                  aria-label="Country of your mobile number"
                  className="h-11 w-36 shrink-0 rounded-board border border-control/60 bg-ground/70 px-2 text-base shadow-[0_1px_0_color-mix(in_srgb,var(--color-ink)_6%,transparent)_inset] outline-none focus:border-live"
                >
                  {COUNTRIES.map((each) => (
                    <option key={each.iso} value={each.iso}>
                      {each.flag} {each.dial}
                    </option>
                  ))}
                </select>
                <input
                  name="mobile"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder="98765 43210"
                  aria-label="Mobile number"
                  className="h-11 min-w-0 flex-1 rounded-board border border-control/60 bg-ground/70 px-3 text-base shadow-[0_1px_0_color-mix(in_srgb,var(--color-ink)_6%,transparent)_inset] outline-none transition-colors focus:border-live focus:shadow-[0_0_18px_-4px_color-mix(in_srgb,var(--color-live)_55%,transparent)] aria-invalid:border-event"
                />
              </div>
              <p className="mt-1 text-sm text-soft">We text a verification code here. Your country comes from this number.</p>
              {error?.fields.mobile && <p className="mt-1 text-sm text-event">{error.fields.mobile}</p>}
            </div>
          )}
          {error && !hasFieldErrors && (
            <p role="alert" className="text-event">
              {error.message}
            </p>
          )}
          <Button type="submit" disabled={busy} className="h-11">
            {isNew ? 'Create account' : 'Sign in'}
          </Button>
        </form>
      )}
      {!pending && (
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
      )}
    </Dialog>
  );
}
