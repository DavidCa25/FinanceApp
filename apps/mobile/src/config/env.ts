/**
 * Configuración pública de la app leída de variables EXPO_PUBLIC_*.
 * Expo las incrusta en tiempo de compilación, por eso se leen una por una.
 */
export interface AppConfig {
  readonly supabaseUrl: string;
  readonly supabasePublishableKey: string;
  readonly siteUrl: string;
  /** Base de la API (Edge Function `api`): atajos, llave de push y calendario. */
  readonly apiUrl: string;
  /** URL a la que el Atajo de Apple Pay manda cada pago. */
  readonly applePayEndpoint: string;
}

const required = (name: string, value: string | undefined): string => {
  if (!value) {
    throw new Error(
      `Falta la variable de entorno ${name}. Revisa apps/mobile/.env (ver .env.example).`,
    );
  }
  return value;
};

export const loadAppConfig = (): AppConfig => {
  const supabaseUrl = required('EXPO_PUBLIC_SUPABASE_URL', process.env.EXPO_PUBLIC_SUPABASE_URL);
  // Opcional: en pruebas E2E la API corre aparte; en producción es la Edge Function.
  const apiUrl = process.env.EXPO_PUBLIC_API_URL || `${supabaseUrl}/functions/v1/api`;
  return {
    supabaseUrl,
    supabasePublishableKey: required(
      'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
      process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    ),
    siteUrl: required('EXPO_PUBLIC_SITE_URL', process.env.EXPO_PUBLIC_SITE_URL),
    apiUrl,
    applePayEndpoint: `${apiUrl}/ingest/apple-pay`,
  };
};
