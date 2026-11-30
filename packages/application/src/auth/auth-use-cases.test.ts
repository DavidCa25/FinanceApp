import { err, ok } from '@nido/domain';
import { describe, expect, it } from 'vitest';
import type { AuthGateway, AuthSession } from './auth-gateway';
import { ObserveSession, SignInWithGoogle, SignOut } from './auth-use-cases';

const session: AuthSession = {
  user: { id: 'user-1', email: 'david@example.com', displayName: 'David' },
};

class InMemoryAuthGateway implements AuthGateway {
  private current: AuthSession | null = null;
  private readonly listeners = new Set<(s: AuthSession | null) => void>();
  failSignIn = false;

  async currentSession() {
    return ok(this.current);
  }

  async signInWithGoogle() {
    if (this.failSignIn) {
      return err({ code: 'AUTH_PROVIDER_UNAVAILABLE' as const, message: 'Google no respondió' });
    }
    this.emit(session);
    return ok(undefined);
  }

  async signOut() {
    this.emit(null);
    return ok(undefined);
  }

  onSessionChange(listener: (s: AuthSession | null) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(next: AuthSession | null) {
    this.current = next;
    for (const listener of this.listeners) listener(next);
  }
}

describe('casos de uso de autenticación', () => {
  it('observa la sesión inicial y sus cambios', async () => {
    const gateway = new InMemoryAuthGateway();
    const seen: Array<string | null> = [];
    await new ObserveSession(gateway).execute((s) => seen.push(s?.user.id ?? null));

    await new SignInWithGoogle(gateway).execute();
    await new SignOut(gateway).execute();

    expect(seen).toEqual([null, 'user-1', null]);
  });

  it('devuelve el error del proveedor sin lanzar excepciones', async () => {
    const gateway = new InMemoryAuthGateway();
    gateway.failSignIn = true;
    const result = await new SignInWithGoogle(gateway).execute();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('AUTH_PROVIDER_UNAVAILABLE');
  });

  it('deja de avisar después de cancelar la suscripción', async () => {
    const gateway = new InMemoryAuthGateway();
    const seen: Array<string | null> = [];
    const unsubscribe = await new ObserveSession(gateway).execute((s) =>
      seen.push(s?.user.id ?? null),
    );
    unsubscribe();
    await new SignInWithGoogle(gateway).execute();
    expect(seen).toEqual([null]);
  });
});
