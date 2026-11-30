import type { Result } from '@nido/domain';
import type { AuthError, AuthGateway, AuthSession, Unsubscribe } from './auth-gateway';

/** Inicia sesión con Google. En web redirige al proveedor y vuelve a la app. */
export class SignInWithGoogle {
  constructor(private readonly auth: AuthGateway) {}

  execute(): Promise<Result<void, AuthError>> {
    return this.auth.signInWithGoogle();
  }
}

export class SignOut {
  constructor(private readonly auth: AuthGateway) {}

  execute(): Promise<Result<void, AuthError>> {
    return this.auth.signOut();
  }
}

/** Entrega la sesión actual y avisa cada vez que cambia (entrar, salir, renovar). */
export class ObserveSession {
  constructor(private readonly auth: AuthGateway) {}

  async execute(listener: (session: AuthSession | null) => void): Promise<Unsubscribe> {
    const unsubscribe = this.auth.onSessionChange(listener);
    const current = await this.auth.currentSession();
    listener(current.ok ? current.value : null);
    return unsubscribe;
  }
}
