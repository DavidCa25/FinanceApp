import type { SupportedStorage } from '@supabase/supabase-js';

/** Web: Supabase usa localStorage y lee la sesión de la URL al volver de Google. */
export const sessionStorage: SupportedStorage | undefined = undefined;
export const detectSessionInUrl = true;
