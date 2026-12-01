import {
  type AlertThresholds,
  CalendarDate,
  type CardSnapshot,
  type CategoryId,
  currentStatementCycle,
  type DateRange,
  DEFAULT_ALERT_THRESHOLDS,
  type HouseholdSnapshot,
  isWithin,
  Money,
  monthlyInstallmentCommitment,
  type PaySchedule,
  summarizeSmallSpend,
} from '@nido/domain';
import type { Account } from '../accounts/account';
import type {
  ChargeHistoryItem,
  InstallmentRecord,
  RuleSettings,
  SubscriptionDecision,
} from '../control/control';
import { detectSubscriptions } from '../control/control-use-cases';
import { periodFor, schedulesFor } from '../planning/pay-period-service';
import type { Income, MemberPaySchedule } from '../planning/planning';

/** Movimiento como lo necesita el motor de avisos. */
export interface SnapshotTransaction extends ChargeHistoryItem {
  readonly accountId: string | null;
  readonly kind: 'expense' | 'income' | 'refund';
}

/** Todo lo que el backend lee de un hogar para revisar sus reglas. */
export interface HouseholdData {
  readonly householdId: string;
  readonly memberIds: readonly string[];
  readonly schedules: readonly MemberPaySchedule[];
  readonly incomes: readonly Income[];
  readonly accounts: readonly Account[];
  readonly transactions: readonly SnapshotTransaction[];
  readonly installments: readonly InstallmentRecord[];
  readonly settings: RuleSettings | null;
  readonly decisions: ReadonlyMap<string, SubscriptionDecision>;
}

const sum = (amounts: readonly Money[]): Money =>
  amounts.reduce((total, amount) => total.add(amount), Money.zero());

const dayOf = (date: Date): CalendarDate => CalendarDate.parse(date.toISOString().slice(0, 10));

/** Gasto neto (compras menos devoluciones) de una cuenta en un rango. */
const netSpent = (
  transactions: readonly SnapshotTransaction[],
  accountId: string,
  range: DateRange,
): Money => {
  const inRange = transactions.filter(
    (transaction) =>
      transaction.accountId === accountId && isWithin(dayOf(transaction.occurredAt), range),
  );
  const total = (kind: SnapshotTransaction['kind']) =>
    sum(
      inRange
        .filter((transaction) => transaction.kind === kind)
        .map((transaction) => transaction.amount),
    );
  return total('expense').subtract(total('refund'));
};

const fixedIncomeOf = (incomes: readonly Income[], userId?: string): Money =>
  sum(
    incomes
      .filter((income) => income.kind === 'fixed' && (!userId || income.userId === userId))
      .map((income) => income.amount),
  );

/** Próxima fecha de pago de la tarjeta y cuántos días faltan. */
const nextDueDate = (dueDay: number, today: CalendarDate): CalendarDate => {
  const inMonth = (month: CalendarDate) =>
    CalendarDate.of(
      month.year,
      month.month,
      Math.min(dueDay, CalendarDate.lastDayOfMonth(month.year, month.month).day),
    );
  const thisMonth = inMonth(today);
  return thisMonth.isBefore(today) ? inMonth(today.addMonths(1)) : thisMonth;
};

const cardSnapshot = (
  account: Account,
  data: HouseholdData,
  period: DateRange,
  today: CalendarDate,
): CardSnapshot => {
  const ownerIncome = fixedIncomeOf(data.incomes, account.ownerId);
  const cycle = account.statementDay ? currentStatementCycle(account.statementDay, today) : null;
  // Lo que se cortó en el ciclo anterior es lo que hay que pagar ahora.
  const previousCycle =
    cycle && account.statementDay
      ? currentStatementCycle(account.statementDay, cycle.start.addDays(-1))
      : null;
  const dueDate = account.paymentDueDay ? nextDueDate(account.paymentDueDay, today) : null;
  return {
    id: account.id,
    privateOwnerId: account.visibility === 'shared' ? null : account.ownerId,
    name: account.name,
    kind: account.kind === 'credit' ? 'credit' : 'debit',
    spentThisPeriod: netSpent(data.transactions, account.id, period),
    referenceIncome: ownerIncome.isZero() ? fixedIncomeOf(data.incomes) : ownerIncome,
    usedOfLimit: cycle ? netSpent(data.transactions, account.id, cycle) : null,
    limit: account.creditLimit ?? null,
    daysToPayment: dueDate ? today.daysUntil(dueDate) : null,
    paymentDue: previousCycle ? netSpent(data.transactions, account.id, previousCycle) : null,
  };
};

const thresholdsFrom = (settings: RuleSettings | null): AlertThresholds =>
  settings
    ? {
        creditVsIncomePercent: settings.creditVsIncomePercent,
        cardLimitPercent: settings.cardLimitPercent,
        installmentsVsIncomePercent: settings.installmentsVsIncomePercent,
        maxSubscriptionsPerKind: settings.maxSubscriptionsPerKind,
        paymentReminderDays: settings.paymentReminderDays,
      }
    : DEFAULT_ALERT_THRESHOLDS;

const centsToMoney = (cents: number): Money => {
  const money = Money.fromCents(cents);
  return money.ok ? money.value : Money.zero();
};

const DEFAULT_SMALL_SPEND_CAP_CENTS = 80_000;
const DEFAULT_SMALL_SPEND_TICKET_CENTS = 15_000;
const SMALL_SPEND_CATEGORIES: readonly CategoryId[] = ['small-spend', 'food', 'fun'];

/** Pagos por mes de un calendario (dos en quincenas, uno en mensual…), mínimo uno. */
const paydaysPerMonth = (schedules: readonly PaySchedule[], today: CalendarDate): number => {
  const month = { start: today.addDays(1 - today.day), end: today.addMonths(1).addDays(-1) };
  return Math.max(
    1,
    schedules.reduce((count, schedule) => count + schedule.paydaysIn(month).length, 0),
  );
};

/**
 * Arma la foto del hogar que revisan las reglas: el periodo de pago vigente, cada tarjeta,
 * gastos hormiga, MSI y suscripciones.
 */
export const buildHouseholdSnapshot = (
  data: HouseholdData,
  today: CalendarDate,
): { snapshot: HouseholdSnapshot; thresholds: AlertThresholds } => {
  const leadMember = data.memberIds[0] ?? '';
  const schedules = schedulesFor(data.schedules, leadMember);
  const period = periodFor(schedules, today);
  const periodIncome = fixedIncomeOf(data.incomes);
  const capCents = data.settings?.smallSpendCap.cents ?? DEFAULT_SMALL_SPEND_CAP_CENTS;

  const periodLines = data.transactions.filter(
    (transaction) =>
      transaction.kind === 'expense' && isWithin(dayOf(transaction.occurredAt), period.range),
  );
  const smallSpend = summarizeSmallSpend(periodLines, {
    maxTicketCents: data.settings?.smallSpendMaxTicket.cents ?? DEFAULT_SMALL_SPEND_TICKET_CENTS,
    capPerPeriodCents: capCents,
    categories: SMALL_SPEND_CATEGORIES,
  });
  const subscriptions = detectSubscriptions(
    data.transactions.filter((transaction) => transaction.kind === 'expense'),
    data.decisions,
  ).filter((subscription) => subscription.decision === null || subscription.decision === 'keep');

  return {
    thresholds: thresholdsFrom(data.settings),
    snapshot: {
      periodKey: period.range.start.toISO(),
      periodIncome,
      cards: data.accounts
        .filter((account) => account.kind === 'credit' || account.kind === 'debit')
        .map((account) => cardSnapshot(account, data, period.range, today)),
      smallSpendTotal: smallSpend.total,
      smallSpendCap: centsToMoney(capCents),
      monthlyInstallments: monthlyInstallmentCommitment(data.installments, today),
      monthlyIncome: periodIncome.multiply(paydaysPerMonth(schedules, today)),
      subscriptions: subscriptions.map((subscription) => ({
        merchant: subscription.merchant,
        kind: subscription.kind,
        monthlyCost: subscription.monthlyCost,
      })),
    },
  };
};
