import type { CategoryId } from '../categories/category';
import { Money } from '../money/money';

/** Compra que cuenta como «gasto hormiga»: pequeña y de una categoría que se repite sin pensar. */
export interface SmallSpendPolicy {
  /** Monto máximo de una compra hormiga, en centavos (por defecto $150). */
  readonly maxTicketCents: number;
  /** Tope por periodo de pago, en centavos; pasarlo dispara el aviso. */
  readonly capPerPeriodCents: number;
  readonly categories: readonly CategoryId[];
}

const DEFAULT_MAX_TICKET_CENTS = 15_000;
const DEFAULT_CAP_PER_PERIOD_CENTS = 80_000;

export const DEFAULT_SMALL_SPEND_POLICY: SmallSpendPolicy = {
  maxTicketCents: DEFAULT_MAX_TICKET_CENTS,
  capPerPeriodCents: DEFAULT_CAP_PER_PERIOD_CENTS,
  categories: ['small-spend', 'food', 'fun'],
};

export interface SpendLine {
  readonly amount: Money;
  readonly categoryId: CategoryId | null;
}

export const isSmallSpend = (line: SpendLine, policy: SmallSpendPolicy): boolean =>
  line.categoryId !== null &&
  policy.categories.includes(line.categoryId) &&
  line.amount.cents <= policy.maxTicketCents;

export interface SmallSpendSummary {
  readonly total: Money;
  readonly count: number;
  readonly capPercent: number;
  readonly overCap: boolean;
}

const PERCENT = 100;

/** Cuánto se fue en hormiga en el periodo y qué tan cerca está del tope. */
export const summarizeSmallSpend = (
  lines: readonly SpendLine[],
  policy: SmallSpendPolicy = DEFAULT_SMALL_SPEND_POLICY,
): SmallSpendSummary => {
  const small = lines.filter((line) => isSmallSpend(line, policy));
  const total = small.reduce((sum, line) => sum.add(line.amount), Money.zero());
  const capCents = policy.capPerPeriodCents;
  const capPercent = capCents > 0 ? Math.round((total.cents / capCents) * PERCENT) : 0;
  return { total, count: small.length, capPercent, overCap: total.cents > capCents };
};
