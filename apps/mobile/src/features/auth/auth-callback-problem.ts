/** Por qué falló el regreso de Google, explicado para la persona. */
export interface AuthCallbackProblem {
  readonly message: string;
  /** Código original, para reportarlo si se repite. */
  readonly code: string;
}

const CANCELLED = 'Cancelaste el inicio de sesión con Google. Cuando quieras, vuelve a intentarlo.';
const EXPIRED =
  'El inicio de sesión tardó demasiado o se abrió en otra pestaña. Intenta de nuevo desde aquí.';
const NOT_CONFIGURED =
  'El inicio con Google no está activado en el servidor. Quien administra Nido debe activarlo en Supabase.';
const SIGNUP_CLOSED = 'Esta cuenta de Google no tiene acceso a Nido todavía.';
const GENERIC = 'Google no pudo completar el inicio de sesión. Intenta de nuevo.';

const MESSAGES: Readonly<Record<string, string>> = {
  access_denied: CANCELLED,
  bad_oauth_state: EXPIRED,
  bad_oauth_callback: EXPIRED,
  flow_state_expired: EXPIRED,
  flow_state_not_found: EXPIRED,
  provider_disabled: NOT_CONFIGURED,
  oauth_provider_not_supported: NOT_CONFIGURED,
  signup_disabled: SIGNUP_CLOSED,
};

/**
 * Lee los parámetros de regreso (`error`, `error_code`, `error_description`) y, si hubo
 * error, regresa el mensaje para la persona. Sin error regresa `null`.
 */
export const authCallbackProblem = (
  params: Readonly<Record<string, string>>,
): AuthCallbackProblem | null => {
  const code = params.error_code ?? params.error;
  if (!code) return null;
  const description = params.error_description ?? '';
  const message =
    MESSAGES[code] ??
    (params.error ? MESSAGES[params.error] : undefined) ??
    (/provider is not enabled/i.test(description) ? NOT_CONFIGURED : GENERIC);
  return { message, code };
};
