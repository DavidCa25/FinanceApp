import { describe, expect, it } from 'vitest';
import { Money } from './money';

const pesos = (amount: number): Money => {
  const result = Money.fromPesos(amount);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

describe('Money', () => {
  it('convierte pesos a centavos sin errores de punto flotante', () => {
    expect(pesos(0.1).add(pesos(0.2)).cents).toBe(30);
    expect(pesos(1184.35).cents).toBe(118_435);
  });

  it('rechaza montos que no son enteros seguros en centavos', () => {
    const result = Money.fromCents(10.5);
    expect(result.ok).toBe(false);
  });

  it('suma, resta y multiplica de forma inmutable', () => {
    const base = pesos(100);
    expect(base.add(pesos(50)).toPesos()).toBe(150);
    expect(base.subtract(pesos(30)).toPesos()).toBe(70);
    expect(base.multiply(0.16).toPesos()).toBe(16);
    expect(base.toPesos()).toBe(100);
  });

  it('reparte sin perder centavos (60/40)', () => {
    const result = pesos(100.01).allocate([60, 40]);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.value.map((part) => part.cents)).toEqual([6001, 4000]);
  });

  it('reparte un peso entre tres sin perder el centavo sobrante', () => {
    const result = pesos(1).allocate([1, 1, 1]);
    if (!result.ok) throw new Error(result.error.message);
    const parts = result.value.map((part) => part.cents);
    expect(parts.reduce((sum, cents) => sum + cents, 0)).toBe(100);
    expect(parts).toEqual([34, 33, 33]);
  });

  it('no permite repartos con pesos inválidos', () => {
    expect(pesos(10).allocate([]).ok).toBe(false);
    expect(pesos(10).allocate([0, 0]).ok).toBe(false);
    expect(pesos(10).allocate([1, -1]).ok).toBe(false);
  });
});
