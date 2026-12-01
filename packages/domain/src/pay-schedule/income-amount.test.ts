import { describe, expect, test } from 'vitest';
import { Money } from '../money/money';
import { monthlyFromPerPayday, perPaydayAmount, perPaydayFromMonthly } from './income-amount';

const pesos = (amount: number) => {
  const money = Money.fromPesos(amount);
  if (!money.ok) throw new Error('monto inválido');
  return money.value;
};

describe('monto del ingreso', () => {
  test('13,500 al mes cobrando por quincena son 6,750 por quincena', () => {
    expect(perPaydayFromMonthly(pesos(13_500), 'semi_monthly').toPesos()).toBe(6_750);
  });

  test('cobrando cada 14 días, el mensual se reparte en 26 pagos al año', () => {
    expect(perPaydayFromMonthly(pesos(13_000), 'biweekly').toPesos()).toBe(6_000);
  });

  test('semanal: 4,000 por semana equivalen a 17,333.33 al mes', () => {
    expect(monthlyFromPerPayday(pesos(4_000), 'weekly').toPesos()).toBeCloseTo(17_333.33, 2);
  });

  test('si se capturó por pago, se queda igual', () => {
    expect(perPaydayAmount(pesos(6_750), 'per-payday', 'semi_monthly').toPesos()).toBe(6_750);
    expect(perPaydayAmount(pesos(13_500), 'monthly', 'monthly').toPesos()).toBe(13_500);
  });
});
