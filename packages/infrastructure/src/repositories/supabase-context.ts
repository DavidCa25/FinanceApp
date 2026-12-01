import type { DataError } from '@nido/application';
import { domainError, err, ok, type Result } from '@nido/domain';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';

const PERMISSION_DENIED = '42501';
const NO_ROWS = 'PGRST116';

/** Traduce errores de Supabase/PostgREST al lenguaje de la aplicación. */
/** Chrome dice «Failed to fetch»; Safari, «Load failed»; Firefox, «NetworkError». */
const NETWORK_FAILURE = /fetch|load failed|networkerror|network request failed/i;

export const toDataError = (error: PostgrestError | Error): DataError => {
  const code = 'code' in error ? error.code : undefined;
  if (code === PERMISSION_DENIED)
    return domainError('UNAUTHORIZED', 'No tienes permiso para esto.');
  if (code === NO_ROWS) return domainError('NOT_FOUND', 'No se encontró.');
  if (NETWORK_FAILURE.test(error.message))
    return domainError('NETWORK', 'Sin conexión. Intenta de nuevo.');
  return domainError('UNKNOWN', error.message);
};

/**
 * Contexto compartido por los repositorios: quién es el usuario y a qué hogar pertenece.
 * El hogar se cachea mientras dure la sesión.
 */
export class SupabaseContext {
  private cachedHousehold: { userId: string; householdId: string } | null = null;

  constructor(readonly client: SupabaseClient) {}

  async userId(): Promise<Result<string, DataError>> {
    const { data } = await this.client.auth.getSession();
    const id = data.session?.user.id;
    return id ? ok(id) : err(domainError('UNAUTHORIZED', 'Inicia sesión de nuevo.'));
  }

  async householdId(): Promise<Result<string, DataError>> {
    const user = await this.userId();
    if (!user.ok) return user;
    if (this.cachedHousehold?.userId === user.value) return ok(this.cachedHousehold.householdId);

    const { data, error } = await this.client
      .from('household_members')
      .select('household_id')
      .eq('user_id', user.value)
      .maybeSingle();
    if (error) return err(toDataError(error));
    if (!data) return err(domainError('NOT_FOUND', 'Todavía no tienes hogar.'));
    this.cachedHousehold = { userId: user.value, householdId: data.household_id };
    return ok(data.household_id);
  }

  forgetHousehold(): void {
    this.cachedHousehold = null;
  }
}
