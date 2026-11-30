import type { DomainError, Result } from '@nido/domain';

export interface AuthUser {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly avatarUrl?: string;
}

export interface AuthSession {
  readonly user: AuthUser;
}

export type AuthErrorCode = 'AUTH_PROVIDER_UNAVAILABLE' | 'AUTH_CANCELLED' | 'AUTH_UNKNOWN';
export type AuthError = DomainError<AuthErrorCode>;

export type Unsubscribe = () => void;

/**
 * Puerto de autenticación. La app no sabe si detrás está Supabase, Better Auth u otro:
 * cambiar de proveedor es escribir otro adaptador.
 */
export interface AuthGateway {
  currentSession(): Promise<Result<AuthSession | null, AuthError>>;
  signInWithGoogle(): Promise<Result<void, AuthError>>;
  signOut(): Promise<Result<void, AuthError>>;
  onSessionChange(listener: (session: AuthSession | null) => void): Unsubscribe;
}
