import {
  CalendarDate,
  type CategoryId,
  type Commitment,
  categoryChanges,
  currentStatementCycle,
  type DateRange,
  emergencyFundMonths,
  type FinancialProfile,
  findWeekdayPeak,
  hoursOfLife,
  isWithin,
  type LessonTopic,
  Money,
  monthlyRecurringCost,
  type PaySchedule,
  projectPeriodSpending,
  type SpendingEvent,
  savingsRatePercent,
  summarizeSmallSpend,
  yearsToFreedom,
} from '@nido/domain';
import { detectSubscriptions } from '../control/control-use-cases';
import type { SnapshotTransaction } from '../jobs/household-snapshot';
import { periodFor, schedulesFor } from '../planning/pay-period-service';
import type { AdvisorData, StoredTip } from './advisor';

const PERCENT = 100;
const FULL_MONTHS = 3;
const PATTERN_DAYS = 56;
const COMPARISON_PERIODS = 3;
const COMMITMENT_DAYS = 90;
const EXTRA_SAVINGS_PERCENT = 5;
const DEFAULT_SMALL_SPEND_CAP_CENTS = 80_000;
const DEFAULT_SMALL_SPEND_TICKET_CENTS = 15_000;
const SMALL_SPEND_CATEGORIES: readonly CategoryId[] = ['small-spend', 'food', 'fun'];
const ESSENTIAL_CATEGORIES: readonly CategoryId[] = [
  'home',
  'utilities',
  'groceries',
  'health',
  'transport',
];

const sum = (amounts: readonly Money[]): Money =>
  amounts.reduce((total, amount) => total.add(amount), Money.zero());
const dayOf = (date: Date): CalendarDate => CalendarDate.parse(date.toISOString().slice(0, 10));
const toPesos = (money: Money): number => money.cents / PERCENT;

const netIn = (transactions: readonly SnapshotTransaction[], range: DateRange): Money => {
  const inRange = transactions.filter((transaction) =>
    isWithin(dayOf(transaction.occurredAt), range),
  );
  const of = (kind: SnapshotTransaction['kind']) =>
    sum(
      inRange
        .filter((transaction) => transaction.kind === kind)
        .map((transaction) => transaction.amount),
    );
  return of('expense').subtract(of('refund'));
};

const eventsIn = (events: readonly SpendingEvent[], range: DateRange): SpendingEvent[] =>
  events.filter((event) => isWithin(event.day, range));

const paydaysPerMonth = (schedules: readonly PaySchedule[], today: CalendarDate): number => {
  const month = { start: today.addDays(1 - today.day), end: today.addMonths(1).addDays(-1) };
  return Math.max(
    1,
    schedules.reduce((count, schedule) => count + schedule.paydaysIn(month).length, 0),
  );
};

/** Los últimos meses completos (sin el mes en curso). */
const previousMonths = (today: CalendarDate, count: number): DateRange[] =>
  Array.from({ length: count }, (_, index) => {
    const start = today.addMonths(-(index + 1));
    return { start, end: start.addMonths(1).addDays(-1) };
  });

/** Años a la libertad financiera hoy y si ahorraran 5 puntos más. */
const freedomOf = (
  invested: Money,
  monthlyIncome: Money,
  monthlyExpenses: Money,
): FinancialProfile['freedom'] => {
  if (monthlyExpenses.cents <= 0) return null;
  const monthlySavings = monthlyIncome.subtract(monthlyExpenses);
  const base = { invested, monthlyExpenses };
  const now = yearsToFreedom({ ...base, monthlySavings });
  const more = yearsToFreedom({
    ...base,
    monthlySavings: monthlySavings.add(monthlyIncome.multiply(EXTRA_SAVINGS_PERCENT / PERCENT)),
  });
  return { target: now.target, years: now.years, yearsWithMoreSavings: more.years };
};

/** El número que un consejo busca mejorar, para medir si lo que intentaron funcionó. */
export const metricForTopic = (
  topic: LessonTopic,
  profile: FinancialProfile,
): { value: number; lowerIsBetter: boolean; label: string } | null => {
  switch (topic) {
    case 'small-spend':
      return {
        value: toPesos(profile.smallSpendMonth),
        lowerIsBetter: true,
        label: 'bajar los gastos hormiga',
      };
    case 'subscriptions':
      return {
        value: toPesos(profile.subscriptionsMonthly),
        lowerIsBetter: true,
        label: 'pagar menos suscripciones',
      };
    case 'credit':
      return profile.maxCreditUsagePercent === null
        ? null
        : {
            value: profile.maxCreditUsagePercent,
            lowerIsBetter: true,
            label: 'usar menos el crédito',
          };
    case 'conscious-spending':
      return {
        value: toPesos(profile.projectedPeriodSpending),
        lowerIsBetter: true,
        label: 'gastar con intención',
      };
    case 'emergency-fund':
      return profile.emergencyMonths === null
        ? null
        : {
            value: profile.emergencyMonths,
            lowerIsBetter: false,
            label: 'crecer el fondo de emergencia',
          };
    case 'pay-yourself-first':
    case 'automation':
    case 'freedom':
      return profile.savingsRatePercent === null
        ? null
        : { value: profile.savingsRatePercent, lowerIsBetter: false, label: 'ahorrar más' };
    default:
      return null;
  }
};

/**
 * Perfil financiero de una persona a partir de los movimientos reales del hogar: lo que el
 * consejero «aprende» de ustedes. Nada se inventa: si falta un dato, ese hallazgo no aparece.
 */
export const buildFinancialProfile = (
  data: AdvisorData,
  userId: string,
  today: CalendarDate,
  tips: readonly StoredTip[] = [],
): FinancialProfile => {
  const schedules = schedulesFor(data.schedules, userId);
  const period = periodFor(schedules, today);
  const periodIncome = sum(
    data.incomes.filter((income) => income.kind === 'fixed').map((income) => income.amount),
  );
  const monthlyIncome = periodIncome.multiply(paydaysPerMonth(schedules, today));
  const expenses = data.transactions.filter((transaction) => transaction.kind === 'expense');
  const events: SpendingEvent[] = expenses.map((transaction) => ({
    amount: transaction.amount,
    day: dayOf(transaction.occurredAt),
    categoryId: transaction.categoryId,
    merchant: transaction.merchant,
  }));

  const spentThisPeriod = netIn(data.transactions, period.range);
  const totalDays = period.range.start.daysUntil(period.range.end) + 1;
  const daysElapsed = period.range.start.daysUntil(today) + 1;

  const months = previousMonths(today, FULL_MONTHS);
  const monthlyExpenses = months.map((range) => netIn(data.transactions, range));
  const averageExpenses = sum(monthlyExpenses).multiply(1 / FULL_MONTHS);
  const hasHistory = monthlyExpenses.some((amount) => amount.cents > 0);
  const savingsRate = hasHistory
    ? savingsRatePercent(
        monthlyExpenses.map((amount) => ({ income: monthlyIncome, expenses: amount })),
      )
    : null;

  const balances = data.accounts.filter(
    (account) => account.currentBalance !== undefined && account.kind !== 'credit',
  );
  const essentials = sum(
    months.flatMap((range) =>
      eventsIn(events, range)
        .filter((event) => event.categoryId && ESSENTIAL_CATEGORIES.includes(event.categoryId))
        .map((event) => event.amount),
    ),
  ).multiply(1 / FULL_MONTHS);
  const liquid = sum(balances.map((account) => account.currentBalance ?? Money.zero()));
  const emergencyMonths = balances.length > 0 ? emergencyFundMonths(liquid, essentials) : null;

  const monthStart = today.addDays(1 - today.day);
  const smallSpend = summarizeSmallSpend(eventsIn(events, { start: monthStart, end: today }), {
    maxTicketCents: data.settings?.smallSpendMaxTicket.cents ?? DEFAULT_SMALL_SPEND_TICKET_CENTS,
    capPerPeriodCents: data.settings?.smallSpendCap.cents ?? DEFAULT_SMALL_SPEND_CAP_CENTS,
    categories: SMALL_SPEND_CATEGORIES,
  });

  const subscriptions = detectSubscriptions(expenses, data.decisions).filter(
    (subscription) => subscription.decision === null || subscription.decision === 'keep',
  );

  const previousWindows = Array.from({ length: COMPARISON_PERIODS }, (_, index) => ({
    start: period.range.start.addDays(-totalDays * (index + 1)),
    end: period.range.start.addDays(-totalDays * index - 1),
  }));
  const jumps = categoryChanges(
    eventsIn(events, { start: period.range.start, end: today }),
    previousWindows.map((range) => eventsIn(events, range)),
  ).map((change) => ({
    name: data.categoryNames.get(change.categoryId) ?? change.categoryId,
    changePercent: change.changePercent,
    current: change.current,
  }));

  const creditUsages = data.accounts
    .filter((account) => account.kind === 'credit' && account.creditLimit && account.statementDay)
    .map((account) => {
      const cycle = currentStatementCycle(account.statementDay ?? 1, today);
      const used = netIn(
        data.transactions.filter((transaction) => transaction.accountId === account.id),
        cycle,
      );
      return Math.round((used.cents / (account.creditLimit?.cents ?? 1)) * PERCENT);
    });

  const freedom = hasHistory ? freedomOf(data.investedTotal, monthlyIncome, averageExpenses) : null;

  const profileWithoutCommitments: FinancialProfile = {
    periodKey: period.range.start.toISO(),
    monthlyIncome,
    available: periodIncome.subtract(spentThisPeriod),
    projectedPeriodSpending: projectPeriodSpending(spentThisPeriod, daysElapsed, totalDays),
    periodIncome,
    savingsRatePercent: savingsRate,
    emergencyMonths,
    smallSpendMonth: smallSpend.total,
    smallSpendHours: hoursOfLife(smallSpend.total, monthlyIncome),
    subscriptionsMonthly: monthlyRecurringCost(subscriptions),
    weekdayPeak: findWeekdayPeak(
      eventsIn(events, { start: today.addDays(-PATTERN_DAYS), end: today }),
    ),
    categoryJumps: jumps,
    maxCreditUsagePercent: creditUsages.length > 0 ? Math.max(...creditUsages) : null,
    hasCostlyDebt: data.accounts.some((account) => (account.annualRatePercent ?? 0) > 0),
    freedom,
    commitments: [],
  };

  const commitments: Commitment[] = tips
    .filter(
      (tip) =>
        tip.feedback === 'will-try' &&
        tip.baseline !== null &&
        tip.date.daysUntil(today) <= COMMITMENT_DAYS,
    )
    .flatMap((tip) => {
      const metric = metricForTopic(tip.topic, profileWithoutCommitments);
      return metric
        ? [
            {
              tipId: tip.tipId,
              topic: tip.topic,
              label: metric.label,
              baseline: tip.baseline ?? 0,
              current: metric.value,
              lowerIsBetter: metric.lowerIsBetter,
            },
          ]
        : [];
    });

  return { ...profileWithoutCommitments, commitments };
};
