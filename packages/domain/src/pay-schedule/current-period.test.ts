import { describe, expect, it } from 'vitest';
import { CalendarDate } from '../calendar/calendar-date';
import { currentPayPeriod, daysLeftInPeriod } from './current-period';
import { DEFAULT_PAY_SCHEDULE_RECORD, payScheduleFromRecord } from './pay-schedule-factory';

const date = CalendarDate.parse;

describe('currentPayPeriod', () => {
  const schedule = payScheduleFromRecord(DEFAULT_PAY_SCHEDULE_RECORD);

  it('encuentra la quincena en curso (1–15 dic queda 30 nov–14 dic)', () => {
    const period = currentPayPeriod([schedule], date('2026-12-06'));
    // 30 nov 2026 es lunes (último día del mes); el siguiente pago es el martes 15 dic.
    expect(period?.range.start.toISO()).toBe('2026-11-30');
    expect(period?.range.end.toISO()).toBe('2026-12-14');
  });

  it('cuenta los días que faltan incluyendo hoy', () => {
    const period = currentPayPeriod([schedule], date('2026-12-06'));
    expect(period && daysLeftInPeriod(period, date('2026-12-06'))).toBe(9);
  });

  it('interpreta 31 como último día y adelanta fines de semana', () => {
    const period = currentPayPeriod([schedule], date('2027-02-20'));
    // 28 feb 2027 es domingo → viernes 26.
    expect(period?.range.end.toISO()).toBe('2027-02-25');
  });

  it('construye calendarios catorcenales', () => {
    const biweekly = payScheduleFromRecord({
      ...DEFAULT_PAY_SCHEDULE_RECORD,
      frequency: 'biweekly',
      days: null,
      anchorDate: '2026-11-06',
      nonWorkingDayPolicy: 'keep',
    });
    const period = currentPayPeriod([biweekly], date('2026-11-25'));
    expect(period?.range.start.toISO()).toBe('2026-11-20');
    expect(period?.range.end.toISO()).toBe('2026-12-03');
  });
});
