import { createClient, type SupabaseClient, type SupportedStorage } from '@supabase/supabase-js';

export interface SupabaseConfig {
  readonly url: string;
  readonly publishableKey: string;
  /** Almacenamiento de la sesión: localStorage en web, AsyncStorage en nativo. */
  readonly storage?: SupportedStorage;
  /** En web se lee la sesión de la URL al volver del login de Google. */
  readonly detectSessionInUrl: boolean;
}

export const createSupabaseClient = (config: SupabaseConfig): SupabaseClient =>
  createClient(config.url, config.publishableKey, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: config.detectSessionInUrl,
      ...(config.storage ? { storage: config.storage } : {}),
    },
  });
