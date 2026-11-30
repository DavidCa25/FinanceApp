import { describe, expect, it } from 'vitest';
import { CalendarDate, Weekday } from './calendar-date';

describe('CalendarDate', () => {
  it('calcula el último día del mes, incluidos años bisiestos', () => {
    expect(CalendarDate.lastDayOfMonth(2027, 2).day).toBe(28);
    expect(CalendarDate.lastDayOfMonth(2028, 2).day).toBe(29);
    expect(CalendarDate.lastDayOfMonth(2026, 12).day).toBe(31);
  });

  it('normaliza desbordes al sumar días', () => {
    expect(CalendarDate.of(2026, 12, 31).addDays(1).toISO()).toBe('2027-01-01');
  });

  it('sabe el día de la semana y si es fin de semana', () => {
    const sunday = CalendarDate.of(2026, 11, 15);
    expect(sunday.weekday()).toBe(Weekday.Sunday);
    expect(sunday.isWeekend()).toBe(true);
    expect(CalendarDate.of(2026, 12, 15).isWeekend()).toBe(false);
  });

  it('parsea y serializa ISO', () => {
    expect(CalendarDate.parse('2027-08-14').toISO()).toBe('2027-08-14');
  });
});

describe('plusMonthsKeepingDay', () => {
  it('conserva el día o usa el último del mes', () => {
    expect(CalendarDate.parse('2026-11-04').plusMonthsKeepingDay(1).toISO()).toBe('2026-12-04');
    expect(CalendarDate.parse('2027-01-31').plusMonthsKeepingDay(1).toISO()).toBe('2027-02-28');
  });
});
