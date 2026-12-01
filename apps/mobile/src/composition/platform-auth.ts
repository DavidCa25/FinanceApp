import type { SupportedStorage } from '@supabase/supabase-js';

/** Web: Supabase usa localStorage y lee la sesión de la URL al volver de Google. */
export const sessionStorage: SupportedStorage | undefined = undefined;
export const detectSessionInUrl = true;

/**
 * A dónde regresa Google: la misma dirección desde la que se abrió la app (producción o la
 * vista previa de un PR). Así no depende de que la variable de build traiga la URL correcta.
 */
export const authRedirectUrl = (configured: string): string =>
  globalThis.location?.origin ?? configured;
