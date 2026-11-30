import { describe, expect, it } from 'vitest';
import { CalendarDate } from '../calendar/calendar-date';
import { type Holidays, PaySchedule, payPeriodsFrom } from './pay-schedule';
import { DaysOfMonthRule, EveryNWeeksRule, semiMonthly15AndLast } from './payday-rules';

const date = CalendarDate.parse;
const isoList = (dates: readonly CalendarDate[]) => dates.map((d) => d.toISO());

describe('PaySchedule', () => {
  it('quincena 15 y último, respetando febrero', () => {
    const schedule = new PaySchedule({
      rule: semiMonthly15AndLast(),
      nonWorkingDayPolicy: 'keep',
      effectiveFrom: date('2026-01-01'),
    });
    const paydays = schedule.paydaysIn({ start: date('2027-01-01'), end: date('2027-02-28') });
    expect(isoList(paydays)).toEqual(['2027-01-15', '2027-01-31', '2027-02-15', '2027-02-28']);
  });

  it('adelanta al día hábil anterior cuando el pago cae en fin de semana', () => {
    const schedule = new PaySchedule({
      rule: semiMonthly15AndLast(),
      nonWorkingDayPolicy: 'previous-business-day',
      effectiveFrom: date('2026-01-01'),
    });
    // 15 nov 2026 es domingo → viernes 13; 30 nov es lunes.
    const paydays = schedule.paydaysIn({ start: date('2026-11-01'), end: date('2026-11-30') });
    expect(isoList(paydays)).toEqual(['2026-11-13', '2026-11-30']);
  });

  it('salta días festivos además de fines de semana', () => {
    const newYearsEve: Holidays = { isHoliday: (d) => d.toISO() === '2026-12-31' };
    const schedule = new PaySchedule({
      rule: semiMonthly15AndLast(),
      nonWorkingDayPolicy: 'previous-business-day',
      effectiveFrom: date('2026-01-01'),
    });
    const paydays = schedule.paydaysIn(
      { start: date('2026-12-16'), end: date('2026-12-31') },
      newYearsEve,
    );
    expect(isoList(paydays)).toEqual(['2026-12-30']);
  });

  it('permite otros días de pago (10 y 25) y pago mensual', () => {
    const range = { start: date('2026-12-01'), end: date('2026-12-31') };
    const tenAndTwentyFive = new PaySchedule({
      rule: new DaysOfMonthRule([10, 25]),
      nonWorkingDayPolicy: 'keep',
      effectiveFrom: date('2026-01-01'),
    });
    const monthly = new PaySchedule({
      rule: new DaysOfMonthRule(['last']),
      nonWorkingDayPolicy: 'keep',
      effectiveFrom: date('2026-01-01'),
    });
    expect(isoList(tenAndTwentyFive.paydaysIn(range))).toEqual(['2026-12-10', '2026-12-25']);
    expect(monthly.rule.kind).toBe('monthly');
    expect(isoList(monthly.paydaysIn(range))).toEqual(['2026-12-31']);
  });

  it('calcula pagos catorcenales desde una fecha de referencia', () => {
    const schedule = new PaySchedule({
      rule: new EveryNWeeksRule(date('2026-11-06'), 2),
      nonWorkingDayPolicy: 'keep',
      effectiveFrom: date('2026-11-01'),
    });
    const paydays = schedule.paydaysIn({ start: date('2026-11-10'), end: date('2026-12-31') });
    expect(isoList(paydays)).toEqual(['2026-11-20', '2026-12-04', '2026-12-18']);
  });

  it('respeta la vigencia: al cambiar de trabajo se usa el calendario nuevo', () => {
    const oldJob = new PaySchedule({
      rule: semiMonthly15AndLast(),
      nonWorkingDayPolicy: 'keep',
      effectiveFrom: date('2026-01-01'),
      effectiveTo: date('2026-12-31'),
    });
    const newJob = new PaySchedule({
      rule: new DaysOfMonthRule([10, 25]),
      nonWorkingDayPolicy: 'keep',
      effectiveFrom: date('2027-01-01'),
    });
    const range = { start: date('2026-12-01'), end: date('2027-01-31') };
    const paydays = [...oldJob.paydaysIn(range), ...newJob.paydaysIn(range)];
    expect(isoList(paydays)).toEqual(['2026-12-15', '2026-12-31', '2027-01-10', '2027-01-25']);
  });
});

describe('payPeriodsFrom', () => {
  it('arma periodos del día de pago al día anterior del siguiente', () => {
    const periods = payPeriodsFrom([date('2026-12-15'), date('2026-12-31'), date('2027-01-15')]);
    expect(periods.map((p) => [p.range.start.toISO(), p.range.end.toISO()])).toEqual([
      ['2026-12-15', '2026-12-30'],
      ['2026-12-31', '2027-01-14'],
    ]);
  });
});
