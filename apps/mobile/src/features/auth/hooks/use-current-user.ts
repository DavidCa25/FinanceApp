import type { AuthUser } from '@nido/application';
import { useSession } from '../providers/session-provider';

/** Usuario con sesión. Solo se usa dentro de pantallas privadas (protegidas por el layout). */
export const useCurrentUser = (): AuthUser | null => {
  const session = useSession();
  return session.status === 'signed-in' ? session.session.user : null;
};
