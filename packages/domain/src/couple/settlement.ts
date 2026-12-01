import { Money } from '../money/money';
import { type IncomeWeights, type SplitMode, splitExpense } from '../transactions/split';

/** Gasto compartido: quién pagó y cómo se reparte. */
export interface SharedExpense {
  readonly amount: Money;
  readonly paidBy: string;
  readonly split: SplitMode;
}

/** Pago directo entre la pareja para quedar a mano. */
export interface Settlement {
  readonly from: string;
  readonly to: string;
  readonly amount: Money;
}

export interface CoupleBalance {
  /** Quién le debe a quién; nulo si están a mano. */
  readonly debtor: string | null;
  readonly creditor: string | null;
  readonly amount: Money;
}

/**
 * Saldo neto entre los dos: por cada gasto compartido, lo que le tocaba a la pareja de quien pagó
 * es una deuda; los pagos entre ustedes la saldan. Proporcional usa los ingresos de cada quien.
 */
export const coupleBalance = (
  members: readonly [string, string],
  expenses: readonly SharedExpense[],
  settlements: readonly Settlement[],
  incomeOf: (userId: string) => Money,
): CoupleBalance => {
  const [first, second] = members;
  // Positivo: `second` le debe a `first`.
  let owedToFirst = 0;
  for (const expense of expenses) {
    if (expense.split === 'personal') continue;
    const partner = expense.paidBy === first ? second : first;
    const weights: IncomeWeights = {
      payerIncome: incomeOf(expense.paidBy),
      partnerIncome: incomeOf(partner),
    };
    const shares = splitExpense(expense.amount, expense.split, weights);
    if (!shares.ok) continue;
    owedToFirst +=
      expense.paidBy === first ? shares.value.partner.cents : -shares.value.partner.cents;
  }
  for (const settlement of settlements) {
    owedToFirst += settlement.from === second ? -settlement.amount.cents : settlement.amount.cents;
  }
  const amount = Money.fromCents(Math.abs(owedToFirst));
  const total = amount.ok ? amount.value : Money.zero();
  if (owedToFirst === 0) return { debtor: null, creditor: null, amount: total };
  return owedToFirst > 0
    ? { debtor: second, creditor: first, amount: total }
    : { debtor: first, creditor: second, amount: total };
};
