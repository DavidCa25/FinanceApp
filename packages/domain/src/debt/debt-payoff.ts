import type { Debt } from '../annual/aguinaldo';
import { Money } from '../money/money';

export type PayoffStrategy = 'avalanche' | 'snowball';

/** Pago mínimo estimado de una tarjeta: 5 % del saldo y no menos de $300 (o el saldo, si es menor). */
const MIN_PAYMENT_RATE = 0.05;
const MIN_PAYMENT_FLOOR_CENTS = 30_000;
const MONTHS_PER_YEAR = 12;
const PERCENT = 100;
/** Si a 50 años no se liquida, el pago no alcanza ni para los intereses. */
const MAX_MONTHS = 600;

export interface DebtPayoff {
  readonly debt: Debt;
  /** Meses desde hoy hasta liquidarla (1 = el próximo mes). */
  readonly paidOffInMonths: number;
}

export interface PayoffPlan {
  readonly strategy: PayoffStrategy;
  readonly order: readonly DebtPayoff[];
  readonly months: number;
  readonly totalInterest: Money;
}

const orderFor = (debts: readonly Debt[], strategy: PayoffStrategy): Debt[] =>
  [...debts].sort((a, b) =>
    strategy === 'avalanche'
      ? b.annualRatePercent - a.annualRatePercent || a.balance.cents - b.balance.cents
      : a.balance.cents - b.balance.cents || b.annualRatePercent - a.annualRatePercent,
  );

const minimumOf = (balance: number): number =>
  Math.min(balance, Math.max(Math.round(balance * MIN_PAYMENT_RATE), MIN_PAYMENT_FLOOR_CENTS));

const toMoney = (cents: number): Money => {
  const money = Money.fromCents(Math.round(cents));
  return money.ok ? money.value : Money.zero();
};

/**
 * Simula mes a mes: cada deuda genera su interés, se cubren los mínimos y todo lo que sobra del
 * pago mensual va a la deuda que toca según la estrategia. Devuelve nulo si nunca se liquidan.
 */
export const planDebtPayoff = (
  debts: readonly Debt[],
  monthlyPayment: Money,
  strategy: PayoffStrategy,
): PayoffPlan | null => {
  const ordered = orderFor(
    debts.filter((debt) => debt.balance.cents > 0),
    strategy,
  );
  const balances = new Map(ordered.map((debt) => [debt.id, debt.balance.cents]));
  const paidOff = new Map<string, number>();
  let interest = 0;

  for (let month = 1; month <= MAX_MONTHS && paidOff.size < ordered.length; month += 1) {
    for (const debt of ordered) {
      const balance = balances.get(debt.id) ?? 0;
      if (balance <= 0) continue;
      const monthlyInterest = (balance * debt.annualRatePercent) / PERCENT / MONTHS_PER_YEAR;
      interest += monthlyInterest;
      balances.set(debt.id, balance + monthlyInterest);
    }
    let available = monthlyPayment.cents;
    for (const debt of ordered) {
      const balance = balances.get(debt.id) ?? 0;
      if (balance <= 0) continue;
      const payment = Math.min(minimumOf(balance), available);
      balances.set(debt.id, balance - payment);
      available -= payment;
    }
    for (const debt of ordered) {
      const balance = balances.get(debt.id) ?? 0;
      if (balance <= 0 || available <= 0) continue;
      const payment = Math.min(balance, available);
      balances.set(debt.id, balance - payment);
      available -= payment;
    }
    for (const debt of ordered) {
      if (!paidOff.has(debt.id) && (balances.get(debt.id) ?? 0) <= 0) paidOff.set(debt.id, month);
    }
  }
  if (paidOff.size < ordered.length) return null;
  return {
    strategy,
    order: ordered.map((debt) => ({ debt, paidOffInMonths: paidOff.get(debt.id) ?? 0 })),
    months: Math.max(0, ...paidOff.values()),
    totalInterest: toMoney(interest),
  };
};
