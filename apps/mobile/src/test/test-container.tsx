import type { AuthGateway, AuthSession } from '@nido/application';
import {
  FixedClock,
  InMemoryAccountLifecycle,
  InMemoryAccountRepository,
  InMemoryAlertRepository,
  InMemoryAnnualExpenseRepository,
  InMemoryBudgetRepository,
  InMemoryCalendarLinkRepository,
  InMemoryCaptureRepository,
  InMemoryCardImageStorage,
  InMemoryGoalRepository,
  InMemoryHouseholdRepository,
  InMemoryIncomeRepository,
  InMemoryIngestTokenRepository,
  InMemoryInstallmentRepository,
  InMemoryInvestmentRepository,
  InMemoryLoanRepository,
  InMemoryMoneyDateRepository,
  InMemoryNetWorthHistoryRepository,
  InMemoryOfflineQueue,
  InMemoryPayScheduleRepository,
  InMemoryPersonRepository,
  InMemoryProjectRepository,
  InMemoryPushSubscriptionRepository,
  InMemoryReceiptStorage,
  InMemoryRuleSettingsRepository,
  InMemorySettlementRepository,
  InMemorySubscriptionDecisionRepository,
  InMemoryTipRepository,
  InMemoryTransactionRepository,
  StaticCategoryRepository,
} from '@nido/application/testing';
import { ok } from '@nido/domain';
import { ThemeProvider } from '@nido/ui';
import { QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ContainerProvider } from '@/composition/container-context';
import { type AppContainer, buildUseCases } from '@/composition/use-cases';
import { SessionProvider } from '@/features/auth';

export const TEST_USER: AuthSession = {
  user: { id: 'user-1', email: 'david@test.mx', displayName: 'David Casillas' },
};

const signedInAuth: AuthGateway = {
  currentSession: async () => ok(TEST_USER),
  signInWithGoogle: async () => ok(undefined),
  signOut: async () => ok(undefined),
  onSessionChange: () => () => undefined,
};

/** Puertos en memoria accesibles desde la prueba para preparar datos y revisar efectos. */
export const createTestPorts = (today = '2026-12-06T12:00:00') => ({
  auth: signedInAuth,
  households: new InMemoryHouseholdRepository({ id: TEST_USER.user.id, name: 'David' }),
  accounts: new InMemoryAccountRepository(),
  transactions: new InMemoryTransactionRepository(),
  categories: new StaticCategoryRepository(),
  schedules: new InMemoryPayScheduleRepository(),
  incomes: new InMemoryIncomeRepository(),
  budget: new InMemoryBudgetRepository(),
  goals: new InMemoryGoalRepository(),
  ingestTokens: new InMemoryIngestTokenRepository(),
  capture: new InMemoryCaptureRepository(),
  installments: new InMemoryInstallmentRepository(),
  subscriptionDecisions: new InMemorySubscriptionDecisionRepository(),
  alerts: new InMemoryAlertRepository(),
  ruleSettings: new InMemoryRuleSettingsRepository(),
  pushSubscriptions: new InMemoryPushSubscriptionRepository(),
  people: new InMemoryPersonRepository(),
  calendarLinks: new InMemoryCalendarLinkRepository(),
  settlements: new InMemorySettlementRepository(),
  loans: new InMemoryLoanRepository(),
  annualExpenses: new InMemoryAnnualExpenseRepository(),
  investments: new InMemoryInvestmentRepository(),
  netWorthHistory: new InMemoryNetWorthHistoryRepository(),
  moneyDates: new InMemoryMoneyDateRepository(),
  tips: new InMemoryTipRepository(),
  projects: new InMemoryProjectRepository(),
  receipts: new InMemoryReceiptStorage(),
  lifecycle: new InMemoryAccountLifecycle(),
  offlineQueue: new InMemoryOfflineQueue(),
  cardImages: new InMemoryCardImageStorage(),
  newLocalId: () => 'local-1',
  clock: new FixedClock(today),
});

export type TestPorts = ReturnType<typeof createTestPorts>;

export const createTestContainer = (ports: TestPorts): AppContainer => ({
  config: {
    supabaseUrl: 'http://supabase.test',
    supabasePublishableKey: 'test',
    siteUrl: 'http://nido.test',
    apiUrl: 'http://supabase.test/functions/v1/api',
    applePayEndpoint: 'http://supabase.test/functions/v1/api/ingest/apple-pay',
  },
  ...buildUseCases(ports, 'http://supabase.test/functions/v1/api/calendar'),
});

/** Renderiza una pantalla con tema, caché nueva y casos de uso en memoria. */
export const renderWithApp = async (ui: ReactElement, ports: TestPorts = createTestPorts()) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Number.POSITIVE_INFINITY },
      mutations: { retry: false, gcTime: Number.POSITIVE_INFINITY },
    },
  });
  const utils = await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <ContainerProvider container={createTestContainer(ports)} queryClient={queryClient}>
        <ThemeProvider>
          <SessionProvider>{ui}</SessionProvider>
        </ThemeProvider>
      </ContainerProvider>
    </SafeAreaProvider>,
  );
  return { ...utils, ports, queryClient };
};
