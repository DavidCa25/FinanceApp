import { describe, expect, it } from 'vitest';
import { Money } from '../money/money';
import { computeNetWorth } from './net-worth';

const pesos = (value: number) => {
  const money = Money.fromPesos(value);
  if (!money.ok) throw new Error('monto');
  return money.value;
};

describe('computeNetWorth', () => {
  it('lo que tienen menos lo que deben', () => {
    const result = computeNetWorth({
      cash: [pesos(15_000), pesos(2_000)],
      investments: [pesos(40_000)],
      loansNet: pesos(-500),
      creditDebt: [pesos(8_000)],
      installmentsRemaining: pesos(6_000),
    });
    expect(result.assets.cents).toBe(5_700_000);
    expect(result.liabilities.cents).toBe(1_450_000);
    expect(result.netWorth.cents).toBe(4_250_000);
  });
});
