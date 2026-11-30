import {
  type AccountRepository,
  AddGoalContribution,
  ArchiveAccount,
  type AuthGateway,
  type BudgetRepository,
  type CategoryRepository,
  type Clock,
  ConfirmAllInbox,
  ConfirmInboxItem,
  CreateGoal,
  CreateHousehold,
  CreateHouseholdInvite,
  CreateIngestToken,
  DiscardInboxItem,
  GetAccountsOverview,
  GetBudgetOverview,
  GetHomeSummary,
  GetMyHousehold,
  GetMyPaySchedule,
  GetTransaction,
  type GoalRepository,
  type HouseholdRepository,
  type IncomeRepository,
  type IngestTokenRepository,
  JoinHousehold,
  ListCategories,
  ListGoalPlans,
  ListInbox,
  ListIncomes,
  ListIngestTokens,
  ListTransactions,
  ObserveSession,
  type PayScheduleRepository,
  PlanGoal,
  RecordQuickEntry,
  RemoveIncome,
  RevokeIngestToken,
  SaveAccount,
  SaveBudget,
  SaveIncome,
  SavePaySchedule,
  SignInWithGoogle,
  SignOut,
  type TransactionRepository,
  UpdateTransaction,
} from '@nido/application';
import type { AppConfig } from '@/config/env';

/** Puertos que necesita la app. Producción usa Supabase; las pruebas, dobles en memoria. */
export interface AppPorts {
  readonly auth: AuthGateway;
  readonly households: HouseholdRepository;
  readonly accounts: AccountRepository;
  readonly transactions: TransactionRepository;
  readonly categories: CategoryRepository;
  readonly schedules: PayScheduleRepository;
  readonly incomes: IncomeRepository;
  readonly budget: BudgetRepository;
  readonly goals: GoalRepository;
  readonly ingestTokens: IngestTokenRepository;
  readonly clock: Clock;
}

/** Arma todos los casos de uso a partir de los puertos (inyección por constructor). */
export const buildUseCases = (ports: AppPorts) => {
  const {
    auth,
    households,
    accounts,
    transactions,
    categories,
    schedules,
    incomes,
    budget,
    goals,
    ingestTokens,
    clock,
  } = ports;
  return {
    auth: {
      signInWithGoogle: new SignInWithGoogle(auth),
      signOut: new SignOut(auth),
      observeSession: new ObserveSession(auth),
    },
    household: {
      getMine: new GetMyHousehold(households),
      create: new CreateHousehold(households),
      createInvite: new CreateHouseholdInvite(households),
      join: new JoinHousehold(households),
    },
    accounts: {
      overview: new GetAccountsOverview(accounts, transactions, clock),
      save: new SaveAccount(accounts),
      archive: new ArchiveAccount(accounts),
    },
    transactions: {
      quickEntry: new RecordQuickEntry(transactions, clock),
      listInbox: new ListInbox(transactions),
      confirm: new ConfirmInboxItem(transactions),
      confirmAll: new ConfirmAllInbox(transactions),
      discard: new DiscardInboxItem(transactions),
      list: new ListTransactions(transactions),
      get: new GetTransaction(transactions),
      update: new UpdateTransaction(transactions),
      categories: new ListCategories(categories),
    },
    planning: {
      homeSummary: new GetHomeSummary({ transactions, incomes, schedules, goals, clock }),
      myPaySchedule: new GetMyPaySchedule(schedules),
      savePaySchedule: new SavePaySchedule(schedules, clock),
      listIncomes: new ListIncomes(incomes),
      saveIncome: new SaveIncome(incomes),
      removeIncome: new RemoveIncome(incomes),
      budgetOverview: new GetBudgetOverview({
        budget,
        incomes,
        schedules,
        transactions,
        categories,
        clock,
      }),
      saveBudget: new SaveBudget(budget),
      listGoals: new ListGoalPlans({ goals, schedules, clock }),
      createGoal: new CreateGoal(goals, clock),
      addContribution: new AddGoalContribution(goals, clock),
      planGoal: new PlanGoal({ goals, schedules, clock }),
    },
    shortcuts: {
      list: new ListIngestTokens(ingestTokens),
      create: new CreateIngestToken(ingestTokens),
      revoke: new RevokeIngestToken(ingestTokens),
    },
  };
};

export type UseCases = ReturnType<typeof buildUseCases>;

export interface AppContainer extends UseCases {
  readonly config: AppConfig;
}
