import { describe, expect, it } from 'vitest';
import { categorizeMerchant, categorizeWithLearned } from './categorize-merchant';

describe('categorizeMerchant', () => {
  it.each([
    ['STARBUCKS RFMA 123', 'small-spend'],
    ['OXXO SUC 4521', 'small-spend'],
    ['Superama Del Valle', 'groceries'],
    ['UBER EATS', 'food'],
    ['Uber *Trip', 'transport'],
    ['Canva Pty Ltd', 'subscriptions'],
    ['Farmacia San Pablo', 'health'],
    ['CFE Suministrador', 'utilities'],
    ['Liverpool Perisur', 'shopping'],
    ['Volaris', 'travel'],
  ])('«%s» → %s', (merchant, expected) => {
    expect(categorizeMerchant(merchant)).toBe(expected);
  });

  it('devuelve null si no reconoce el comercio', () => {
    expect(categorizeMerchant('Tienda Doña Mary')).toBeNull();
  });
});

describe('categorizeWithLearned', () => {
  it('lo aprendido del hogar gana sobre las reglas generales', () => {
    const learned = [{ merchantKey: 'oxxo reforma', categoryId: 'groceries' as const }];
    expect(categorizeWithLearned('OXXO REFORMA 123', learned)).toBe('groceries');
    expect(categorizeWithLearned('OXXO CENTRO', learned)).toBe('small-spend');
  });
});
