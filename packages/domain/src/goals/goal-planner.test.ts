import { describe, expect, it } from 'vitest';
import { CalendarDate } from '../calendar/calendar-date';
import { Money } from '../money/money';
import { PaySchedule } from '../pay-schedule/pay-schedule';
import { semiMonthly15AndLast } from '../pay-schedule/payday-rules';
import { planGoal } from './goal-planner';

const pesos = (amount: number) => {
  const result = Money.fromPesos(amount);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};
const date = CalendarDate.parse;

const quincenas = new PaySchedule({
  rule: semiMonthly15AndLast(),
  nonWorkingDayPolicy: 'keep',
  effectiveFrom: date('2026-01-01'),
});
const paydays = quincenas.paydaysIn({ start: date('2026-12-01'), end: date('2027-08-14') });

describe('planGoal (playa en familia)', () => {
  const plan = planGoal({
    target: pesos(32_000),
    saved: pesos(6_000),
    paydays,
    milestones: [{ label: 'Anticipo hotel', amount: pesos(8_000), dueDate: date('2027-03-15') }],
  });

  it('aparta $1,625 en cada una de las 16 quincenas', () => {
    if (!plan.ok) throw new Error(plan.error.message);
    expect(plan.value.periods).toBe(16);
    expect(plan.value.perPeriod.toPesos()).toBe(1625);
  });

  it('paga el anticipo después de la quincena del 15 de marzo y termina con el resto exacto', () => {
    if (!plan.ok) throw new Error(plan.error.message);
    const milestone = plan.value.entries.find((entry) => entry.kind === 'milestone');
    expect(milestone?.date.toISO()).toBe('2027-03-15');
    expect(milestone?.balance.toPesos()).toBe(9_375);
    expect(plan.value.entries.at(-1)?.balance.toPesos()).toBe(24_000);
  });
});

describe('planGoal (casos límite)', () => {
  it('sube el aporte si un anticipo temprano lo exige', () => {
    const plan = planGoal({
      target: pesos(10_000),
      saved: pesos(0),
      paydays: [date('2027-01-15'), date('2027-01-31'), date('2027-02-15'), date('2027-02-28')],
      milestones: [{ label: 'Reserva', amount: pesos(6_000), dueDate: date('2027-01-31') }],
    });
    if (!plan.ok) throw new Error(plan.error.message);
    expect(plan.value.perPeriod.toPesos()).toBe(3_000);
  });

  it('si ya se alcanzó, no hay que apartar nada', () => {
    const plan = planGoal({ target: pesos(1_000), saved: pesos(1_200), paydays });
    expect(plan.ok && plan.value.alreadyReached).toBe(true);
  });

  it('sin días de pago antes de la fecha no se puede planear', () => {
    const plan = planGoal({ target: pesos(1_000), saved: pesos(0), paydays: [] });
    expect(plan.ok).toBe(false);
  });
});
