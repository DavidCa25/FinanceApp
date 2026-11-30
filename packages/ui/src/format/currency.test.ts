import { describe, expect, it } from 'vitest';
import { formatCurrency } from './currency';

describe('formatCurrency', () => {
  it('formatea en pesos mexicanos', () => {
    expect(formatCurrency(118_400)).toBe('$1,184');
    expect(formatCurrency(118_450)).toBe('$1,184.50');
    expect(formatCurrency(-30_000)).toBe('-$300');
    expect(formatCurrency(500, { alwaysShowCents: true })).toBe('$5.00');
  });
});
