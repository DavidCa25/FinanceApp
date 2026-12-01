import { describe, expect, it } from 'vitest';
import { CalendarDate } from '../calendar/calendar-date';
import { Money } from '../money/money';
import { avalancheOrder, planAguinaldo } from './aguinaldo';
import { planAnnualExpenses } from './annual-expenses';

const pesos = (value: number) => {
  const money = Money.fromPesos(value);
  if (!money.ok) throw new Error('monto');
  return money.value;
};

describe('gastos anuales', () => {
  it('divide cada gasto entre los días de pago que faltan', () => {
    const today = CalendarDate.parse('2026-12-08');
    const paydays = (end: CalendarDate) => {
      const days: CalendarDate[] = [];
      for (let cursor = today; !cursor.isAfter(end); cursor = cursor.addDays(1)) {
        if (
          cursor.day === 15 ||
          cursor.day === CalendarDate.lastDayOfMonth(cursor.year, cursor.month).day
        )
          days.push(cursor);
      }
      return days;
    };
    const { plans, perPaydayTotal } = planAnnualExpenses(
      [
        { id: 'seguro', name: 'Seguro del auto', amount: pesos(12_000), month: 3, day: 1 },
        { id: 'predial', name: 'Predial', amount: pesos(2_400), month: 1, day: 31 },
      ],
      today,
      paydays,
    );
    expect(
      plans.map((plan) => [plan.expense.name, plan.nextDue.toISO(), plan.paydaysLeft]),
    ).toEqual([
      ['Predial', '2027-01-31', 4],
      ['Seguro del auto', '2027-03-01', 6],
    ]);
    expect(perPaydayTotal.cents).toBe(60_000 + 200_000);
  });
});

describe('aguinaldo', () => {
  const input = {
    amount: pesos(20_000),
    debts: [
      { id: 'd1', name: 'Tarjeta Invex', balance: pesos(4_000), annualRatePercent: 70 },
      { id: 'd2', name: 'Préstamo', balance: pesos(10_000), annualRatePercent: 30 },
    ],
    januaryCosts: pesos(3_000),
    emergencyGap: pesos(8_000),
  };

  it('ordena deudas por tasa (avalancha)', () => {
    expect(avalancheOrder(input.debts).map((debt) => debt.name)).toEqual([
      'Tarjeta Invex',
      'Préstamo',
    ]);
  });

  it('arma tres planes que siempre suman el aguinaldo y cubren primero enero', () => {
    const plans = planAguinaldo(input);
    expect(plans.map((plan) => plan.id)).toEqual(['balanced', 'debt-free', 'save-more']);
    for (const plan of plans) {
      expect(plan.lines.reduce((sum, line) => sum + line.amount.cents, 0)).toBe(2_000_000);
      expect(plan.lines[0]).toMatchObject({ label: 'Cuesta de enero' });
    }
    const debtFree = plans[1];
    expect(debtFree?.lines.map((line) => [line.label, line.amount.cents])).toEqual([
      ['Cuesta de enero', 300_000],
      ['Pagar Tarjeta Invex', 400_000],
      ['Pagar Préstamo', 1_000_000],
      ['Fondo de emergencia', 210_000],
      ['Para disfrutar sin culpa', 90_000],
    ]);
  });
});
