import type { AuthSession, AuthUser } from '@nido/application';
import type { Session, User } from '@supabase/supabase-js';

const FALLBACK_DISPLAY_NAME = 'Sin nombre';

const readString = (metadata: Record<string, unknown>, key: string): string | undefined => {
  const value = metadata[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
};

/** Traduce el usuario de Supabase (datos de Google) al modelo de la aplicación. */
export const toAuthUser = (user: User): AuthUser => {
  const metadata = user.user_metadata ?? {};
  const avatarUrl = readString(metadata, 'avatar_url') ?? readString(metadata, 'picture');
  return {
    id: user.id,
    email: user.email ?? '',
    displayName:
      readString(metadata, 'full_name') ??
      readString(metadata, 'name') ??
      user.email ??
      FALLBACK_DISPLAY_NAME,
    ...(avatarUrl ? { avatarUrl } : {}),
  };
};

export const toAuthSession = (session: Session | null): AuthSession | null =>
  session ? { user: toAuthUser(session.user) } : null;
