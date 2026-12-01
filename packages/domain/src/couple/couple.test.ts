import { describe, expect, it } from 'vitest';
import { CalendarDate } from '../calendar/calendar-date';
import { Money } from '../money/money';
import { loanStatus, netLoans } from './loans';
import { coupleBalance } from './settlement';

const pesos = (value: number) => {
  const money = Money.fromPesos(value);
  if (!money.ok) throw new Error('monto');
  return money.value;
};

describe('coupleBalance', () => {
  const incomes: Record<string, Money> = { david: pesos(6_000), pareja: pesos(4_000) };
  const incomeOf = (id: string) => incomes[id] ?? Money.zero();

  it('suma lo que le toca a cada quien y resta lo que ya se pagaron', () => {
    const balance = coupleBalance(
      ['david', 'pareja'],
      [
        { amount: pesos(1_000), paidBy: 'david', split: 'equal' },
        { amount: pesos(1_000), paidBy: 'david', split: 'proportional' },
        { amount: pesos(300), paidBy: 'pareja', split: 'equal' },
        { amount: pesos(999), paidBy: 'pareja', split: 'personal' },
      ],
      [{ from: 'pareja', to: 'david', amount: pesos(200) }],
      incomeOf,
    );
    // Mitad: 500 + proporcional 40 %: 400 − 150 que puso la pareja − 200 que ya pagó = 550.
    expect(balance).toMatchObject({ debtor: 'pareja', creditor: 'david' });
    expect(balance.amount.cents).toBe(55_000);
  });

  it('a mano cuando todo cuadra', () => {
    const balance = coupleBalance(
      ['a', 'b'],
      [{ amount: pesos(100), paidBy: 'a', split: 'equal' }],
      [{ from: 'b', to: 'a', amount: pesos(50) }],
      () => Money.zero(),
    );
    expect(balance.debtor).toBeNull();
  });
});

describe('préstamos', () => {
  it('calcula lo pendiente, si ya venció y el neto', () => {
    const today = CalendarDate.parse('2026-12-08');
    const lent = loanStatus(
      {
        id: 'l1',
        counterparty: 'Primo',
        direction: 'lent',
        principal: pesos(3_000),
        payments: [{ id: 'p1', amount: pesos(1_000), paidOn: CalendarDate.parse('2026-11-15') }],
        dueDate: CalendarDate.parse('2026-11-30'),
      },
      today,
    );
    const borrowed = loanStatus(
      {
        id: 'l2',
        counterparty: 'Mamá',
        direction: 'borrowed',
        principal: pesos(500),
        payments: [],
        dueDate: null,
      },
      today,
    );
    expect(lent.outstanding.cents).toBe(200_000);
    expect(lent.isOverdue).toBe(true);
    expect(netLoans([lent, borrowed]).cents).toBe(150_000);
  });
});
