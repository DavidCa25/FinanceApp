import {
  createSupabaseClient,
  createSystemClock,
  SupabaseAccountRepository,
  SupabaseAuthGateway,
  SupabaseBudgetRepository,
  SupabaseCategoryRepository,
  SupabaseContext,
  SupabaseGoalRepository,
  SupabaseHouseholdRepository,
  SupabaseIncomeRepository,
  SupabaseIngestTokenRepository,
  SupabasePayScheduleRepository,
  SupabaseTransactionRepository,
} from '@nido/infrastructure';
import { type AppConfig, loadAppConfig } from '@/config/env';
import { detectSessionInUrl, sessionStorage } from './platform-auth';
import { type AppContainer, buildUseCases } from './use-cases';

export type { AppContainer } from './use-cases';

/**
 * Raíz de composición de producción: el único lugar que conoce los adaptadores concretos.
 * Las features reciben casos de uso y nunca importan infraestructura.
 */
export const createContainer = (config: AppConfig = loadAppConfig()): AppContainer => {
  const client = createSupabaseClient({
    url: config.supabaseUrl,
    publishableKey: config.supabasePublishableKey,
    detectSessionInUrl,
    ...(sessionStorage ? { storage: sessionStorage } : {}),
  });
  const context = new SupabaseContext(client);
  const auth = new SupabaseAuthGateway(client, { redirectTo: config.siteUrl });
  auth.onSessionChange(() => context.forgetHousehold());

  return {
    config,
    ...buildUseCases({
      auth,
      households: new SupabaseHouseholdRepository(context),
      accounts: new SupabaseAccountRepository(context),
      transactions: new SupabaseTransactionRepository(context),
      categories: new SupabaseCategoryRepository(context),
      schedules: new SupabasePayScheduleRepository(context),
      incomes: new SupabaseIncomeRepository(context),
      budget: new SupabaseBudgetRepository(context),
      goals: new SupabaseGoalRepository(context),
      ingestTokens: new SupabaseIngestTokenRepository(context),
      clock: createSystemClock(),
    }),
  };
};
