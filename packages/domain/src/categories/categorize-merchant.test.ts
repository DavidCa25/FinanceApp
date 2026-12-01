import { describe, expect, it } from 'vitest';
import { categorizeMerchant, categorizeWithLearned } from './categorize-merchant';
import { isCategoryId } from './category';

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

describe('categorías propias', () => {
  it('se reconocen y se pueden aprender', () => {
    const custom = 'custom-1f0e6c1a-7f7e-4a5b-9a0b-2d0c3b4e5f60';
    expect(isCategoryId(custom)).toBe(true);
    expect(isCategoryId('custom-x')).toBe(false);
    expect(
      categorizeWithLearned('Croquetas Juliette', [
        { merchantKey: 'croquetas juliette', categoryId: custom },
      ]),
    ).toBe(custom);
  });
});
