import type { AuthError, AuthGateway, AuthSession, Unsubscribe } from '@nido/application';
import { domainError, err, ok, type Result } from '@nido/domain';
import type { SupabaseClient } from '@supabase/supabase-js';
import { toAuthSession } from './supabase-user-mapper';

export interface SupabaseAuthOptions {
  /** URL a la que Google regresa después de iniciar sesión. */
  readonly redirectTo: string;
}

const toAuthError = (message: string): AuthError => domainError('AUTH_UNKNOWN', message);

/** Adaptador de `AuthGateway` sobre Supabase Auth con Google. */
export class SupabaseAuthGateway implements AuthGateway {
  constructor(
    private readonly client: SupabaseClient,
    private readonly options: SupabaseAuthOptions,
  ) {}

  async currentSession(): Promise<Result<AuthSession | null, AuthError>> {
    const { data, error } = await this.client.auth.getSession();
    if (error) return err(toAuthError(error.message));
    return ok(toAuthSession(data.session));
  }

  async signInWithGoogle(): Promise<Result<void, AuthError>> {
    const { error } = await this.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: this.options.redirectTo },
    });
    if (error) return err(domainError('AUTH_PROVIDER_UNAVAILABLE', error.message));
    return ok(undefined);
  }

  async signOut(): Promise<Result<void, AuthError>> {
    const { error } = await this.client.auth.signOut();
    if (error) return err(toAuthError(error.message));
    return ok(undefined);
  }

  onSessionChange(listener: (session: AuthSession | null) => void): Unsubscribe {
    const { data } = this.client.auth.onAuthStateChange((_event, session) => {
      listener(toAuthSession(session));
    });
    return () => data.subscription.unsubscribe();
  }
}
