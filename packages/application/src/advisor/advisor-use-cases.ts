import {
  type CalendarDate,
  type CategoryId,
  chooseDailyTip,
  type DailyTip,
  type FinancialProfile,
  generateInsights,
  type Insight,
  loanStatus,
  Money,
  netLoans,
  ok,
  type Result,
  type TipFeedback,
} from '@nido/domain';
import type { AccountRepository } from '../accounts/account';
import type {
  InstallmentRepository,
  RuleSettingsRepository,
  SubscriptionDecisionRepository,
} from '../control/control';
import type { LoanRepository } from '../couple/couple';
import type { HouseholdRepository } from '../household/household';
import type {
  BudgetRepository,
  IncomeRepository,
  PayScheduleRepository,
} from '../planning/planning';
import type { Clock } from '../shared/clock';
import type { DataError } from '../shared/errors';
import type { CategoryRepository, TransactionRepository } from '../transactions/transaction';
import type { InvestmentRepository } from '../wealth/wealth';
import type { AdvisorData, StoredTip, TipRepository } from './advisor';
import { buildFinancialProfile, metricForTopic } from './financial-profile';

const HISTORY_DAYS = 400;
const MILLISECONDS_PER_DAY = 86_400_000;
const HISTORY_LIMIT = 5000;

export interface AdvisorRepositories {
  readonly households: HouseholdRepository;
  readonly schedules: PayScheduleRepository;
  readonly incomes: IncomeRepository;
  readonly accounts: AccountRepository;
  readonly transactions: TransactionRepository;
  readonly installments: InstallmentRepository;
  readonly ruleSettings: RuleSettingsRepository;
  readonly subscriptionDecisions: SubscriptionDecisionRepository;
  readonly investments: InvestmentRepository;
  readonly loans: LoanRepository;
  readonly categories: CategoryRepository;
  readonly budget: BudgetRepository;
  readonly clock: Clock;
}

/** Reúne lo que el consejero necesita desde la app (con los permisos de quien tiene sesión). */
export const loadAdvisorData = async (
  repos: AdvisorRepositories,
): Promise<Result<AdvisorData, DataError>> => {
  const from = new Date(repos.clock.now().getTime() - HISTORY_DAYS * MILLISECONDS_PER_DAY);
  const [
    household,
    schedules,
    incomes,
    accounts,
    transactions,
    installments,
    settings,
    decisions,
    investments,
    loans,
    categories,
    budget,
  ] = await Promise.all([
    repos.households.findMine(),
    repos.schedules.listHousehold(),
    repos.incomes.listHousehold(),
    repos.accounts.list(),
    repos.transactions.list({ status: 'confirmed', from, limit: HISTORY_LIMIT }),
    repos.installments.list(),
    repos.ruleSettings.get(),
    repos.subscriptionDecisions.list(),
    repos.investments.list(),
    repos.loans.list(),
    repos.categories.list(),
    repos.budget.getAllocations(),
  ]);
  if (!household.ok) return household;
  if (!schedules.ok) return schedules;
  if (!incomes.ok) return incomes;
  if (!accounts.ok) return accounts;
  if (!transactions.ok) return transactions;
  if (!installments.ok) return installments;
  if (!settings.ok) return settings;
  if (!decisions.ok) return decisions;
  if (!investments.ok) return investments;
  if (!loans.ok) return loans;
  if (!categories.ok) return categories;
  if (!budget.ok) return budget;
  const today = repos.clock.today();
  return ok({
    householdId: household.value?.id ?? '',
    memberIds: household.value?.members.map((member) => member.userId) ?? [],
    schedules: schedules.value,
    incomes: incomes.value,
    accounts: accounts.value,
    transactions: transactions.value.map((transaction) => ({
      merchant: transaction.merchant,
      amount: transaction.amount,
      occurredAt: transaction.occurredAt,
      categoryId: transaction.categoryId,
      accountId: transaction.accountId,
      kind: transaction.kind,
      transferAccountId: transaction.transferAccountId ?? null,
    })),
    installments: installments.value,
    settings: settings.value,
    decisions: decisions.value,
    investedTotal: investments.value.reduce(
      (sum, investment) => sum.add(investment.currentValue),
      Money.zero(),
    ),
    loansNet: netLoans(loans.value.map((loan) => loanStatus(loan, today))),
    categoryNames: new Map<CategoryId, string>(
      categories.value.map((category) => [category.id, category.name]),
    ),
    budget: budget.value,
    categoryConcepts: new Map(categories.value.map((category) => [category.id, category.concept])),
  });
};

export interface AdvisorOverview {
  readonly profile: FinancialProfile;
  readonly insights: readonly Insight[];
}

/** Consejero: hallazgos sobre sus números y su salud financiera. */
export class GetAdvisorOverview {
  constructor(
    private readonly repos: AdvisorRepositories,
    private readonly tips: TipRepository,
  ) {}

  async execute(userId: string): Promise<Result<AdvisorOverview, DataError>> {
    const [data, history] = await Promise.all([loadAdvisorData(this.repos), this.tips.history()]);
    if (!data.ok) return data;
    if (!history.ok) return history;
    const profile = buildFinancialProfile(
      data.value,
      userId,
      this.repos.clock.today(),
      history.value,
    );
    return ok({ profile, insights: generateInsights(profile) });
  }
}

export type TodayTip =
  | { readonly kind: 'stored'; readonly tip: StoredTip }
  | { readonly kind: 'fresh'; readonly tip: DailyTip };

/** El consejo de hoy: el que ya se guardó, o uno nuevo elegido con sus datos y su historial. */
export const tipForToday = (
  data: AdvisorData,
  userId: string,
  today: CalendarDate,
  history: readonly StoredTip[],
): TodayTip => {
  const stored = history.find((tip) => tip.date.equals(today));
  if (stored) return { kind: 'stored', tip: stored };
  const profile = buildFinancialProfile(data, userId, today, history);
  return {
    kind: 'fresh',
    tip: chooseDailyTip({
      insights: generateInsights(profile),
      history: history.map((tip) => ({
        tipId: tip.tipId,
        topic: tip.topic,
        date: tip.date,
        feedback: tip.feedback,
      })),
      today,
    }),
  };
};

/** El mismo consejo todo el día, en la app y en el widget. */
export class GetTodayTip {
  constructor(
    private readonly repos: AdvisorRepositories,
    private readonly tips: TipRepository,
  ) {}

  async execute(userId: string): Promise<Result<StoredTip, DataError>> {
    const history = await this.tips.history();
    if (!history.ok) return history;
    const today = this.repos.clock.today();
    const existing = history.value.find((tip) => tip.date.equals(today));
    if (existing) return ok(existing);
    const data = await loadAdvisorData(this.repos);
    if (!data.ok) return data;
    const choice = tipForToday(data.value, userId, today, history.value);
    return choice.kind === 'stored' ? ok(choice.tip) : this.tips.saveForDate(choice.tip, today);
  }
}

export interface TipHistoryOverview {
  readonly tips: readonly StoredTip[];
  readonly answered: number;
  readonly commitments: number;
}

export class ListTipHistory {
  constructor(private readonly tips: TipRepository) {}

  async execute(): Promise<Result<TipHistoryOverview, DataError>> {
    const history = await this.tips.history();
    if (!history.ok) return history;
    return ok({
      tips: history.value,
      answered: history.value.filter((tip) => tip.feedback).length,
      commitments: history.value.filter((tip) => tip.feedback === 'will-try').length,
    });
  }
}

/**
 * Respuesta al consejo: entrena al consejero. «Lo voy a intentar» guarda cómo está hoy el número
 * que el consejo busca mejorar, para avisarles después si funcionó.
 */
export class AnswerTip {
  constructor(
    private readonly repos: AdvisorRepositories,
    private readonly tips: TipRepository,
  ) {}

  async execute(
    tip: StoredTip,
    feedback: TipFeedback,
    userId: string,
  ): Promise<Result<void, DataError>> {
    if (feedback !== 'will-try') return this.tips.answer(tip.id, feedback, null);
    const data = await loadAdvisorData(this.repos);
    if (!data.ok) return data;
    const profile = buildFinancialProfile(data.value, userId, this.repos.clock.today());
    return this.tips.answer(tip.id, feedback, metricForTopic(tip.topic, profile)?.value ?? null);
  }
}
