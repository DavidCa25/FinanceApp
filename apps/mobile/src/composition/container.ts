import { ObserveSession, SignInWithGoogle, SignOut } from '@nido/application';
import { createSupabaseClient, SupabaseAuthGateway } from '@nido/infrastructure';
import { type AppConfig, loadAppConfig } from '@/config/env';
import { detectSessionInUrl, sessionStorage } from './platform-auth';

/**
 * Raíz de composición: el único lugar que conoce los adaptadores concretos.
 * Las features reciben casos de uso y nunca importan infraestructura.
 */
export interface AppContainer {
  readonly config: AppConfig;
  readonly auth: {
    readonly signInWithGoogle: SignInWithGoogle;
    readonly signOut: SignOut;
    readonly observeSession: ObserveSession;
  };
}

export const createContainer = (config: AppConfig = loadAppConfig()): AppContainer => {
  const supabase = createSupabaseClient({
    url: config.supabaseUrl,
    publishableKey: config.supabasePublishableKey,
    detectSessionInUrl,
    ...(sessionStorage ? { storage: sessionStorage } : {}),
  });
  const authGateway = new SupabaseAuthGateway(supabase, { redirectTo: config.siteUrl });

  return {
    config,
    auth: {
      signInWithGoogle: new SignInWithGoogle(authGateway),
      signOut: new SignOut(authGateway),
      observeSession: new ObserveSession(authGateway),
    },
  };
};
