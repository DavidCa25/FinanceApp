import { describe, expect, it } from 'vitest';
import { CalendarDate } from '../calendar/calendar-date';
import { Money } from '../money/money';
import { creditUsagePercent, currentStatementCycle } from './statement-cycle';

const date = CalendarDate.parse;
const cents = (value: number) => {
  const result = Money.fromCents(value);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

describe('ciclo de corte', () => {
  it('antes del corte: del corte anterior +1 al corte de este mes', () => {
    const cycle = currentStatementCycle(20, date('2026-12-06'));
    expect([cycle.start.toISO(), cycle.end.toISO()]).toEqual(['2026-11-21', '2026-12-20']);
  });

  it('después del corte: termina en el corte del mes siguiente', () => {
    const cycle = currentStatementCycle(12, date('2026-12-15'));
    expect([cycle.start.toISO(), cycle.end.toISO()]).toEqual(['2026-12-13', '2027-01-12']);
  });

  it('día 31 en meses cortos usa el último día', () => {
    const cycle = currentStatementCycle(31, date('2027-02-10'));
    expect([cycle.start.toISO(), cycle.end.toISO()]).toEqual(['2027-02-01', '2027-02-28']);
  });

  it('calcula el porcentaje de uso del límite', () => {
    expect(creditUsagePercent(cents(970_000), cents(1_200_000))).toBe(81);
  });
});
