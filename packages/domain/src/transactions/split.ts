import { Money, type MoneyError } from '../money/money';
import { ok, type Result } from '../shared/result';

/** Cómo se reparte un gasto entre la pareja. */
export type SplitMode = 'personal' | 'equal' | 'proportional';

export interface SplitShares {
  /** Lo que le corresponde a quien pagó. */
  readonly payer: Money;
  /** Lo que le corresponde a la pareja (lo que le debe a quien pagó). */
  readonly partner: Money;
}

export interface IncomeWeights {
  readonly payerIncome: Money;
  readonly partnerIncome: Money;
}

const EQUAL_WEIGHTS = [1, 1] as const;

const weightsFor = (mode: SplitMode, incomes?: IncomeWeights): readonly number[] => {
  if (mode !== 'proportional' || !incomes) return EQUAL_WEIGHTS;
  const total = incomes.payerIncome.cents + incomes.partnerIncome.cents;
  return total > 0 ? [incomes.payerIncome.cents, incomes.partnerIncome.cents] : EQUAL_WEIGHTS;
};

/**
 * Reparte un gasto. Proporcional usa los ingresos de cada quien (ej. 60/40);
 * si no hay ingresos registrados, se reparte a la mitad.
 */
export const splitExpense = (
  amount: Money,
  mode: SplitMode,
  incomes?: IncomeWeights,
): Result<SplitShares, MoneyError> => {
  if (mode === 'personal') return ok({ payer: amount, partner: Money.zero(amount.currency) });

  const parts = amount.allocate(weightsFor(mode, incomes));
  if (!parts.ok) return parts;
  const [payer = Money.zero(), partner = Money.zero()] = parts.value;
  return ok({ payer, partner });
};
