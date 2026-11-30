import { describe, expect, it } from 'vitest';
import { parseMoneyText } from './parse-money-text';

const cents = (text: string) => {
  const result = parseMoneyText(text);
  return result.ok ? result.value.cents : result.error.code;
};

describe('parseMoneyText', () => {
  it.each([
    ['$1,184.00', 118_400],
    ['MX$1,184.50', 118_450],
    ['$89', 8_900],
    ['1184.5', 118_450],
    ['1,184', 118_400],
    ['1.184,50', 118_450],
    ['MX$ 1 184,50', 118_450],
    ['12,5', 1_250],
    ['-$250.00', -25_000],
    ['($250.00)', -25_000],
  ])('entiende «%s»', (text, expected) => {
    expect(cents(text)).toBe(expected);
  });

  it.each(['', 'gratis', '$', '1.2.3,4,5'])('rechaza «%s»', (text) => {
    expect(cents(text)).toBe('MONEY_TEXT_INVALID');
  });
});
