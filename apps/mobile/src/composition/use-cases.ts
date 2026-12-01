import {
  type AccountRepository,
  AddGoalContribution,
  AddLoanPayment,
  type AlertRepository,
  type AnnualExpenseRepository,
  AnswerTip,
  ArchiveAccount,
  type AuthGateway,
  type BudgetRepository,
  type CalendarLinkRepository,
  type CaptureRepository,
  type CategoryRepository,
  type Clock,
  ConfirmAllInbox,
  ConfirmInboxItem,
  CreateCalendarLink,
  CreateGoal,
  CreateHousehold,
  CreateHouseholdInvite,
  CreateIngestToken,
  DecideSubscription,
  DisablePushNotifications,
  DiscardInboxItem,
  DiscardUnrecognizedEvent,
  EnablePushNotifications,
  ForgetLearnedTemplate,
  GetAccountsOverview,
  GetAdvisorOverview,
  GetAguinaldoPlans,
  GetAnnualPlan,
  GetBudgetOverview,
  GetCoupleBalance,
  GetDeductibles,
  GetHomeSummary,
  GetInstallments,
  GetLoans,
  GetMyHousehold,
  GetMyPaySchedule,
  GetNetWorth,
  GetReports,
  GetRuleSettings,
  GetSubscriptions,
  GetTodayTip,
  GetTransaction,
  type GoalRepository,
  type HouseholdRepository,
  type IncomeRepository,
  type IngestTokenRepository,
  type InstallmentRepository,
  type InvestmentRepository,
  JoinHousehold,
  LearnCategoryFromCorrection,
  ListAlerts,
  ListBirthdays,
  ListCategories,
  ListGoalPlans,
  ListInbox,
  ListIncomes,
  ListIngestTokens,
  ListLearnedTemplates,
  ListMoneyDates,
  ListTipHistory,
  ListTransactions,
  ListUnrecognizedEvents,
  type LoanRepository,
  MarkAlertsRead,
  type MoneyDateRepository,
  type NetWorthHistoryRepository,
  ObserveSession,
  type PayScheduleRepository,
  type PersonRepository,
  PlanGoal,
  type PushSubscriptionRepository,
  RecordQuickEntry,
  RecordSettlement,
  RemoveAnnualExpense,
  RemoveIncome,
  RemoveInstallment,
  RemoveInvestment,
  RemoveLoan,
  RemovePerson,
  ResolvePossibleDuplicate,
  RevokeIngestToken,
  type RuleSettingsRepository,
  SaveAccount,
  SaveAnnualExpense,
  SaveBudget,
  SaveIncome,
  SaveInstallment,
  SaveInvestment,
  SaveLoan,
  SaveMoneyDate,
  SavePaySchedule,
  SavePerson,
  SaveRuleSettings,
  type SettlementRepository,
  SignInWithGoogle,
  SignOut,
  type SubscriptionDecisionRepository,
  TeachMessageFormat,
  type TipRepository,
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
  readonly capture: CaptureRepository;
  readonly installments: InstallmentRepository;
  readonly subscriptionDecisions: SubscriptionDecisionRepository;
  readonly alerts: AlertRepository;
  readonly ruleSettings: RuleSettingsRepository;
  readonly pushSubscriptions: PushSubscriptionRepository;
  readonly people: PersonRepository;
  readonly calendarLinks: CalendarLinkRepository;
  readonly settlements: SettlementRepository;
  readonly loans: LoanRepository;
  readonly annualExpenses: AnnualExpenseRepository;
  readonly investments: InvestmentRepository;
  readonly netWorthHistory: NetWorthHistoryRepository;
  readonly moneyDates: MoneyDateRepository;
  readonly tips: TipRepository;
  readonly clock: Clock;
}

/** Arma todos los casos de uso a partir de los puertos (inyección por constructor). */
export const buildUseCases = (ports: AppPorts, calendarBaseUrl: string) => {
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
    capture,
    installments,
    subscriptionDecisions,
    alerts,
    ruleSettings,
    pushSubscriptions,
    people,
    calendarLinks,
    settlements,
    loans,
    annualExpenses,
    investments,
    netWorthHistory,
    moneyDates,
    tips,
    clock,
  } = ports;
  const advisorRepos = {
    households,
    schedules,
    incomes,
    accounts,
    transactions,
    installments,
    ruleSettings,
    subscriptionDecisions,
    investments,
    loans,
    categories,
    clock,
  };
  const learner = new LearnCategoryFromCorrection(capture);
  return {
    /** Fecha de hoy según el reloj de la app (fijo en pruebas). */
    today: () => clock.today(),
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
      confirm: new ConfirmInboxItem(transactions, learner),
      confirmAll: new ConfirmAllInbox(transactions),
      discard: new DiscardInboxItem(transactions),
      list: new ListTransactions(transactions),
      get: new GetTransaction(transactions),
      update: new UpdateTransaction(transactions, learner),
      resolveDuplicate: new ResolvePossibleDuplicate(transactions),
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
    capture: {
      listUnrecognized: new ListUnrecognizedEvents(capture),
      discardEvent: new DiscardUnrecognizedEvent(capture),
      teach: new TeachMessageFormat(capture, transactions),
      listTemplates: new ListLearnedTemplates(capture),
      forgetTemplate: new ForgetLearnedTemplate(capture),
    },
    control: {
      installments: new GetInstallments(installments, clock),
      saveInstallment: new SaveInstallment(installments),
      removeInstallment: new RemoveInstallment(installments),
      subscriptions: new GetSubscriptions(transactions, subscriptionDecisions, clock),
      decideSubscription: new DecideSubscription(subscriptionDecisions),
      alerts: new ListAlerts(alerts),
      markAlertsRead: new MarkAlertsRead(alerts),
      ruleSettings: new GetRuleSettings(ruleSettings),
      saveRuleSettings: new SaveRuleSettings(ruleSettings),
      enablePush: new EnablePushNotifications(pushSubscriptions),
      disablePush: new DisablePushNotifications(pushSubscriptions),
      birthdays: new ListBirthdays(people, clock),
      savePerson: new SavePerson(people),
      removePerson: new RemovePerson(people),
      calendarLink: new CreateCalendarLink(calendarLinks, calendarBaseUrl),
    },
    couple: {
      balance: new GetCoupleBalance({ households, transactions, settlements, incomes }),
      settle: new RecordSettlement(settlements, clock),
      loans: new GetLoans(loans, clock),
      saveLoan: new SaveLoan(loans),
      addLoanPayment: new AddLoanPayment(loans),
      removeLoan: new RemoveLoan(loans),
    },
    wealth: {
      annualPlan: new GetAnnualPlan({ annual: annualExpenses, schedules, clock }),
      saveAnnual: new SaveAnnualExpense(annualExpenses),
      removeAnnual: new RemoveAnnualExpense(annualExpenses),
      aguinaldo: new GetAguinaldoPlans({ accounts, annual: annualExpenses, transactions, clock }),
      netWorth: new GetNetWorth({
        accounts,
        investments,
        loans,
        installments,
        transactions,
        history: netWorthHistory,
        clock,
      }),
      saveInvestment: new SaveInvestment(investments),
      removeInvestment: new RemoveInvestment(investments),
      reports: new GetReports({ transactions, categories, clock }),
      deductibles: new GetDeductibles(transactions, clock),
      moneyDates: new ListMoneyDates(moneyDates),
      saveMoneyDate: new SaveMoneyDate(moneyDates, clock),
    },
    advisor: {
      overview: new GetAdvisorOverview(advisorRepos, tips),
      todayTip: new GetTodayTip(advisorRepos, tips),
      answer: new AnswerTip(advisorRepos, tips),
      history: new ListTipHistory(tips),
    },
  };
};

export type UseCases = ReturnType<typeof buildUseCases>;

export interface AppContainer extends UseCases {
  readonly config: AppConfig;
}
