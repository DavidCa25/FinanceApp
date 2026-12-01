import {
  createSupabaseClient,
  createSystemClock,
  SupabaseAccountRepository,
  SupabaseAlertRepository,
  SupabaseAnnualExpenseRepository,
  SupabaseAuthGateway,
  SupabaseBudgetRepository,
  SupabaseCalendarLinkRepository,
  SupabaseCaptureRepository,
  SupabaseCategoryRepository,
  SupabaseContext,
  SupabaseGoalRepository,
  SupabaseHouseholdRepository,
  SupabaseIncomeRepository,
  SupabaseIngestTokenRepository,
  SupabaseInstallmentRepository,
  SupabaseInvestmentRepository,
  SupabaseLoanRepository,
  SupabaseMoneyDateRepository,
  SupabaseNetWorthHistoryRepository,
  SupabasePayScheduleRepository,
  SupabasePersonRepository,
  SupabasePushSubscriptionRepository,
  SupabaseRuleSettingsRepository,
  SupabaseSettlementRepository,
  SupabaseSubscriptionDecisionRepository,
  SupabaseTipRepository,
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
    ...buildUseCases(
      {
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
        capture: new SupabaseCaptureRepository(context),
        installments: new SupabaseInstallmentRepository(context),
        subscriptionDecisions: new SupabaseSubscriptionDecisionRepository(context),
        alerts: new SupabaseAlertRepository(context),
        ruleSettings: new SupabaseRuleSettingsRepository(context),
        pushSubscriptions: new SupabasePushSubscriptionRepository(context),
        people: new SupabasePersonRepository(context),
        calendarLinks: new SupabaseCalendarLinkRepository(context),
        settlements: new SupabaseSettlementRepository(context),
        loans: new SupabaseLoanRepository(context),
        annualExpenses: new SupabaseAnnualExpenseRepository(context),
        investments: new SupabaseInvestmentRepository(context),
        netWorthHistory: new SupabaseNetWorthHistoryRepository(context),
        moneyDates: new SupabaseMoneyDateRepository(context),
        tips: new SupabaseTipRepository(context),
        clock: createSystemClock(),
      },
      `${config.apiUrl}/calendar`,
    ),
  };
};
