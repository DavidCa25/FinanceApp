import { IngestApplePayPayment } from '@nido/application';
import { createSupabaseIngestPorts, createSystemClock } from '@nido/infrastructure';
import { createClient } from '@supabase/supabase-js';
import { createApiApp } from './app';

export interface ServerConfig {
  readonly supabaseUrl: string;
  readonly serviceKey: string;
}

/** Raíz de composición del backend: conecta los adaptadores con los casos de uso. */
export const createServerApp = (config: ServerConfig) => {
  const admin = createClient(config.supabaseUrl, config.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const ports = createSupabaseIngestPorts(admin, createSystemClock());
  return createApiApp({ ingestApplePay: new IngestApplePayPayment(ports) });
};
