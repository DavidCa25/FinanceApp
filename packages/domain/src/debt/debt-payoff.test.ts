import { describe, expect, it } from 'vitest';
import { Money } from '../money/money';
import { planDebtPayoff } from './debt-payoff';

const pesos = (value: number) => {
  const money = Money.fromPesos(value);
  if (!money.ok) throw new Error('monto');
  return money.value;
};

const debts = [
  { id: 'invex', name: 'Invex', balance: pesos(15_000), annualRatePercent: 70 },
  { id: 'bbva', name: 'BBVA', balance: pesos(4_000), annualRatePercent: 40 },
];

describe('planDebtPayoff', () => {
  it('avalancha paga menos intereses que bola de nieve', () => {
    const avalanche = planDebtPayoff(debts, pesos(3_000), 'avalanche');
    const snowball = planDebtPayoff(debts, pesos(3_000), 'snowball');
    expect(avalanche?.order.map((item) => item.debt.name)).toEqual(['Invex', 'BBVA']);
    expect(snowball?.order.map((item) => item.debt.name)).toEqual(['BBVA', 'Invex']);
    expect(avalanche?.totalInterest.cents).toBeLessThan(snowball?.totalInterest.cents ?? 0);
    expect(avalanche?.months).toBeGreaterThan(5);
    expect(avalanche?.months).toBeLessThan(10);
  });

  it('si el pago no cubre ni los intereses, no hay fecha', () => {
    expect(planDebtPayoff(debts, pesos(500), 'avalanche')).toBeNull();
  });

  it('sin deudas no hay nada que pagar', () => {
    expect(planDebtPayoff([], pesos(1_000), 'avalanche')).toMatchObject({ months: 0, order: [] });
  });
});
