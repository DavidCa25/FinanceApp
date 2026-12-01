import { describe, expect, it } from 'vitest';
import { formatCurrency, splitCurrency } from './currency';

describe('splitCurrency', () => {
  it('separa el símbolo (y el signo) de la cifra', () => {
    expect(splitCurrency('$1,184.50')).toEqual({ symbol: '$', digits: '1,184.50' });
    expect(splitCurrency('-$300')).toEqual({ symbol: '-$', digits: '300' });
    expect(splitCurrency('0')).toEqual({ symbol: '', digits: '0' });
  });
});

describe('formatCurrency', () => {
  it('formatea en pesos mexicanos', () => {
    expect(formatCurrency(118_400)).toBe('$1,184');
    expect(formatCurrency(118_450)).toBe('$1,184.50');
    expect(formatCurrency(-30_000)).toBe('-$300');
    expect(formatCurrency(500, { alwaysShowCents: true })).toBe('$5.00');
  });
});
