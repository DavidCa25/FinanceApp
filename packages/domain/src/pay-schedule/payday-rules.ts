import { CalendarDate, type DateRange, isWithin } from '../calendar/calendar-date';

/** Día del mes en que se cobra: un número (1–31) o el último día del mes. */
export type DayOfMonth = number | 'last';

const DAYS_PER_WEEK = 7;
const WEEKS_PER_FORTNIGHT = 2;

/**
 * Estrategia que calcula las fechas nominales de pago (antes de ajustar por fines de semana).
 * Cada frecuencia (semanal, catorcenal, quincenal, mensual) es una implementación distinta.
 */
export interface PaydayRule {
  readonly kind: 'weekly' | 'biweekly' | 'semi-monthly' | 'monthly';
  nominalPaydaysIn(range: DateRange): CalendarDate[];
}

const resolveDay = (year: number, month: number, day: DayOfMonth): CalendarDate => {
  const lastDay = CalendarDate.lastDayOfMonth(year, month);
  if (day === 'last' || day >= lastDay.day) return lastDay;
  return CalendarDate.of(year, month, day);
};

const monthsCovering = (range: DateRange): Array<{ year: number; month: number }> => {
  const months: Array<{ year: number; month: number }> = [];
  let cursor = CalendarDate.of(range.start.year, range.start.month, 1);
  while (!cursor.isAfter(range.end)) {
    months.push({ year: cursor.year, month: cursor.month });
    cursor = cursor.addMonths(1);
  }
  return months;
};

/** Pagos en días fijos del mes; con dos días es la quincena (ej. 15 y último). */
export class DaysOfMonthRule implements PaydayRule {
  readonly kind: 'semi-monthly' | 'monthly';

  constructor(readonly days: readonly DayOfMonth[]) {
    this.kind = days.length > 1 ? 'semi-monthly' : 'monthly';
  }

  nominalPaydaysIn(range: DateRange): CalendarDate[] {
    return monthsCovering(range)
      .flatMap(({ year, month }) => this.days.map((day) => resolveDay(year, month, day)))
      .filter((date) => isWithin(date, range))
      .sort((a, b) => a.compareTo(b));
  }
}

/** Pagos cada N semanas a partir de una fecha de referencia (semanal o catorcenal). */
export class EveryNWeeksRule implements PaydayRule {
  readonly kind: 'weekly' | 'biweekly';
  private readonly intervalDays: number;

  constructor(
    readonly anchor: CalendarDate,
    weeks: 1 | typeof WEEKS_PER_FORTNIGHT,
  ) {
    this.kind = weeks === 1 ? 'weekly' : 'biweekly';
    this.intervalDays = weeks * DAYS_PER_WEEK;
  }

  nominalPaydaysIn(range: DateRange): CalendarDate[] {
    const offset = this.anchor.daysUntil(range.start);
    const stepsToStart = Math.ceil(offset / this.intervalDays);
    const paydays: CalendarDate[] = [];
    let current = this.anchor.addDays(stepsToStart * this.intervalDays);
    while (!current.isAfter(range.end)) {
      paydays.push(current);
      current = current.addDays(this.intervalDays);
    }
    return paydays;
  }
}

export const semiMonthly15AndLast = (): PaydayRule => new DaysOfMonthRule([15, 'last']);
