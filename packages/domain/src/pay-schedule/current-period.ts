import type { CalendarDate } from '../calendar/calendar-date';
import {
  type Holidays,
  noHolidays,
  type PayPeriod,
  type PaySchedule,
  payPeriodsFrom,
} from './pay-schedule';

/** Ventana suficiente para encontrar el día de pago anterior y el siguiente en cualquier frecuencia. */
const SEARCH_WINDOW_DAYS = 70;

/**
 * Periodo de pago en el que cae `today`: desde el último día de pago hasta el día antes del siguiente.
 * Combina varios calendarios (ej. cambio de trabajo a mitad de mes).
 */
export const currentPayPeriod = (
  schedules: readonly PaySchedule[],
  today: CalendarDate,
  holidays: Holidays = noHolidays,
): PayPeriod | null => {
  const range = {
    start: today.addDays(-SEARCH_WINDOW_DAYS),
    end: today.addDays(SEARCH_WINDOW_DAYS),
  };
  const paydays = schedules
    .flatMap((schedule) => schedule.paydaysIn(range, holidays))
    .sort((a, b) => a.compareTo(b))
    .filter((date, index, all) => index === 0 || !date.equals(all[index - 1] as CalendarDate));

  return (
    payPeriodsFrom(paydays).find(
      (period) => !today.isBefore(period.range.start) && !today.isAfter(period.range.end),
    ) ?? null
  );
};

export const daysLeftInPeriod = (period: PayPeriod, today: CalendarDate): number =>
  today.daysUntil(period.range.end) + 1;
