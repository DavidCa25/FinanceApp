/**
 * Configuración pública de la app leída de variables EXPO_PUBLIC_*.
 * Expo las incrusta en tiempo de compilación, por eso se leen una por una.
 */
export interface AppConfig {
  readonly supabaseUrl: string;
  readonly supabasePublishableKey: string;
  readonly siteUrl: string;
}

const required = (name: string, value: string | undefined): string => {
  if (!value) {
    throw new Error(
      `Falta la variable de entorno ${name}. Revisa apps/mobile/.env (ver .env.example).`,
    );
  }
  return value;
};

export const loadAppConfig = (): AppConfig => ({
  supabaseUrl: required('EXPO_PUBLIC_SUPABASE_URL', process.env.EXPO_PUBLIC_SUPABASE_URL),
  supabasePublishableKey: required(
    'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  ),
  siteUrl: required('EXPO_PUBLIC_SITE_URL', process.env.EXPO_PUBLIC_SITE_URL),
});
