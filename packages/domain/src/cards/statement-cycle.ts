import { CalendarDate, type DateRange } from '../calendar/calendar-date';
import type { Money } from '../money/money';

const clampDay = (year: number, month: number, day: number): CalendarDate => {
  const last = CalendarDate.lastDayOfMonth(year, month);
  return CalendarDate.of(year, month, Math.min(day, last.day));
};

/** Ciclo de la tarjeta en curso: del día siguiente al último corte hasta el próximo corte. */
export const currentStatementCycle = (statementDay: number, today: CalendarDate): DateRange => {
  const cutThisMonth = clampDay(today.year, today.month, statementDay);
  const nextCut = today.isAfter(cutThisMonth)
    ? clampDay(today.addMonths(1).year, today.addMonths(1).month, statementDay)
    : cutThisMonth;
  const previousMonth = nextCut.addMonths(-1);
  const previousCut = clampDay(previousMonth.year, previousMonth.month, statementDay);
  return { start: previousCut.addDays(1), end: nextCut };
};

/** Porcentaje del límite usado (0–100+, entero). */
export const creditUsagePercent = (used: Money, limit: Money): number =>
  limit.cents > 0 ? Math.round((used.cents / limit.cents) * 100) : 0;

/** Umbral a partir del cual la tarjeta se marca en alerta (regla de crédito usado). */
export const HIGH_CREDIT_USAGE_PERCENT = 70;
