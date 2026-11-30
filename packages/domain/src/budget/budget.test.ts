import { describe, expect, it } from 'vitest';
import { Money } from '../money/money';
import { budgetProgress, suggestAllocation } from './budget';

const pesos = (amount: number) => {
  const result = Money.fromPesos(amount);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

describe('presupuesto', () => {
  it('sugiere 40/30/30 y la suma da exacto el ingreso', () => {
    const result = suggestAllocation(pesos(14_500));
    if (!result.ok) throw new Error(result.error.message);
    const total = Object.values(result.value).reduce((sum, money) => sum + money.cents, 0);
    expect(total).toBe(1_450_000);
    expect(result.value.fixed.toPesos()).toBe(5075);
    expect(result.value.savings.toPesos()).toBe(1450);
  });

  it('marca los conceptos donde se pasaron', () => {
    const progress = budgetProgress(
      { fun: pesos(1500), fixed: pesos(5000) },
      { fun: pesos(1800), fixed: pesos(2900) },
    );
    const fun = progress.find((item) => item.concept === 'fun');
    const fixed = progress.find((item) => item.concept === 'fixed');
    expect(fun?.overspent).toBe(true);
    expect(fun?.remaining.toPesos()).toBe(-300);
    expect(fixed?.overspent).toBe(false);
    expect(fixed?.ratio).toBeCloseTo(0.58);
  });
});
