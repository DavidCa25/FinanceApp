import { describe, expect, it } from 'vitest';
import { Money } from '../money/money';
import { splitExpense } from './split';

const pesos = (amount: number) => {
  const result = Money.fromPesos(amount);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};
const shares = (result: ReturnType<typeof splitExpense>) => {
  if (!result.ok) throw new Error(result.error.message);
  return [result.value.payer.cents, result.value.partner.cents];
};

describe('splitExpense', () => {
  it('personal: todo le toca a quien pagó', () => {
    expect(shares(splitExpense(pesos(500), 'personal'))).toEqual([50_000, 0]);
  });

  it('a la mitad sin perder centavos', () => {
    expect(shares(splitExpense(pesos(1184.01), 'equal'))).toEqual([59_201, 59_200]);
  });

  it('proporcional a los ingresos (60/40)', () => {
    const incomes = { payerIncome: pesos(8700), partnerIncome: pesos(5800) };
    expect(shares(splitExpense(pesos(3500), 'proportional', incomes))).toEqual([210_000, 140_000]);
  });

  it('proporcional sin ingresos registrados cae a la mitad', () => {
    expect(shares(splitExpense(pesos(100), 'proportional'))).toEqual([5_000, 5_000]);
  });
});
