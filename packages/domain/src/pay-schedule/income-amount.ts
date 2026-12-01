import type { Money } from '../money/money';
import type { PayFrequency } from './pay-schedule-factory';

const MONTHS_PER_YEAR = 12;

/** Cuántos días de pago hay en un año con cada frecuencia. */
export const PAYDAYS_PER_YEAR: Readonly<Record<PayFrequency, number>> = {
  semi_monthly: 24,
  monthly: 12,
  biweekly: 26,
  weekly: 52,
};

/** Cómo capturó la persona el monto: lo que le llega cada pago o lo que gana al mes. */
export type IncomeAmountBasis = 'per-payday' | 'monthly';

/** De sueldo mensual a lo que llega en cada día de pago (ej. 13,500 al mes → 6,750 por quincena). */
export const perPaydayFromMonthly = (monthly: Money, frequency: PayFrequency): Money =>
  monthly.multiply(MONTHS_PER_YEAR / PAYDAYS_PER_YEAR[frequency]);

/** De lo que llega en cada día de pago a lo que equivale al mes. */
export const monthlyFromPerPayday = (perPayday: Money, frequency: PayFrequency): Money =>
  perPayday.multiply(PAYDAYS_PER_YEAR[frequency] / MONTHS_PER_YEAR);

/** Lo que llega en cada día de pago, sin importar cómo se capturó. */
export const perPaydayAmount = (
  amount: Money,
  basis: IncomeAmountBasis,
  frequency: PayFrequency,
): Money => (basis === 'monthly' ? perPaydayFromMonthly(amount, frequency) : amount);
