import { createContext, type ReactNode, useCallback, useContext, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { SignInDialog } from '../components/SignInDialog';
import { session } from '../services/session';
import type { User } from '../services/types';

interface Auth {
  user: User | null;
  signOut(): void;
  /**
   * Resolves to true once the fan is signed in, right away or after the dialog, and to false when they close it. The
   * caller can then simply go on with what the fan wanted to do.
   */
  requireSignIn(reason?: string): Promise<boolean>;
}

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const user = useSyncExternalStore(session.subscribe, session.get)?.user ?? null;
  const [dialog, setDialog] = useState<{ reason: string | undefined } | null>(null);
  const finish = useRef<(signedIn: boolean) => void>(() => undefined);

  const requireSignIn = useCallback((reason?: string) => {
    if (session.get()) {
      return Promise.resolve(true);
    }
    finish.current(false);
    setDialog({ reason });
    return new Promise<boolean>((resolve) => {
      finish.current = resolve;
    });
  }, []);

  const close = (signedIn: boolean) => {
    setDialog(null);
    finish.current(signedIn);
  };

  const auth = useMemo(
    () => ({ user, requireSignIn, signOut: () => session.set(null) }),
    [user, requireSignIn],
  );
  return (
    <AuthContext value={auth}>
      {children}
      {dialog && <SignInDialog reason={dialog.reason} onSignedIn={() => close(true)} onClose={() => close(false)} />}
    </AuthContext>
  );
}

export function useAuth(): Auth {
  return useContext(AuthContext)!;
}
