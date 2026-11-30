import type { AuthSession } from '@nido/application';
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { useContainer } from '@/composition/container-context';

export type SessionState =
  | { readonly status: 'loading' }
  | { readonly status: 'signed-out' }
  | { readonly status: 'signed-in'; readonly session: AuthSession };

const SessionContext = createContext<SessionState>({ status: 'loading' });

const toState = (session: AuthSession | null): SessionState =>
  session ? { status: 'signed-in', session } : { status: 'signed-out' };

/** Mantiene la sesión actual disponible para toda la app y reacciona a sus cambios. */
export function SessionProvider({ children }: { readonly children: ReactNode }) {
  const { auth } = useContainer();
  const [state, setState] = useState<SessionState>({ status: 'loading' });

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let active = true;
    auth.observeSession
      .execute((session) => {
        if (active) setState(toState(session));
      })
      .then((stop) => {
        if (active) unsubscribe = stop;
        else stop();
      });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [auth.observeSession]);

  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>;
}

export const useSession = (): SessionState => useContext(SessionContext);
