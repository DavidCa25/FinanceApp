import { merchantKey } from '../capture/text-similarity';
import type { CategoryId } from './category';

/** Regla de categorización: si el comercio coincide con el patrón, se sugiere la categoría. */
export interface CategorizationRule {
  readonly pattern: RegExp;
  readonly categoryId: CategoryId;
}

/**
 * Reglas iniciales para comercios comunes en México. El orden importa: la primera que coincide gana
 * (ej. «Uber Eats» es comida antes que «Uber» transporte). En fases siguientes se suman las
 * reglas aprendidas de las correcciones del usuario.
 */
export const DEFAULT_CATEGORIZATION_RULES: readonly CategorizationRule[] = [
  { pattern: /uber\s*eats|rappi|didi\s*food|sin\s*delantal/i, categoryId: 'food' },
  {
    pattern: /oxxo|7[\s-]?eleven|starbucks|circle\s*k|kiosko|tim\s*hortons/i,
    categoryId: 'small-spend',
  },
  {
    pattern:
      /superama|walmart|soriana|chedraui|la\s*comer|costco|sam'?s|h-?e-?b|bodega\s*aurrera|city\s*market/i,
    categoryId: 'groceries',
  },
  {
    pattern: /uber|didi|cabify|metro|pemex|gasolin|bp\s|shell|mobil|caseta|ado\b/i,
    categoryId: 'transport',
  },
  {
    pattern:
      /netflix|spotify|disney|max\b|hbo|prime\s*video|canva|claude|anthropic|openai|chatgpt|icloud|apple\.com|youtube\s*premium/i,
    categoryId: 'subscriptions',
  },
  {
    pattern:
      /farmacia|san\s*pablo|benavides|similares|del\s*ahorro|hospital|doctor|m[eé]dic|dentist/i,
    categoryId: 'health',
  },
  {
    pattern: /cin[eé]polis|cinemex|ticketmaster|steam|playstation|xbox|nintendo|bar\b|cantina/i,
    categoryId: 'fun',
  },
  {
    pattern: /cfe|telmex|totalplay|izzi|megacable|telcel|at&t|movistar|naturgy|agua/i,
    categoryId: 'utilities',
  },
  {
    pattern: /liverpool|palacio\s*de\s*hierro|amazon|mercado\s*libre|shein|zara|coppel|sears/i,
    categoryId: 'shopping',
  },
  {
    pattern: /aerom[eé]xico|volaris|viva\s*aerobus|airbnb|booking|hotel|expedia/i,
    categoryId: 'travel',
  },
  {
    pattern: /restaurante|tacos|pizza|sushi|caf[eé]|burger|vips|sanborns|toks/i,
    categoryId: 'food',
  },
];

/** Sugiere una categoría para un comercio; `null` si ninguna regla aplica. */
export const categorizeMerchant = (
  merchant: string,
  rules: readonly CategorizationRule[] = DEFAULT_CATEGORIZATION_RULES,
): CategoryId | null => rules.find((rule) => rule.pattern.test(merchant))?.categoryId ?? null;

/** Categoría que el hogar eligió para un comercio (se aprende al corregir en la bandeja). */
export interface LearnedCategory {
  readonly merchantKey: string;
  readonly categoryId: CategoryId;
}

/** Primero lo aprendido del hogar; si no hay, las reglas generales. */
export const categorizeWithLearned = (
  merchant: string,
  learned: readonly LearnedCategory[],
): CategoryId | null => {
  const key = merchantKey(merchant);
  const match = key ? learned.find((rule) => rule.merchantKey === key) : undefined;
  return match?.categoryId ?? categorizeMerchant(merchant);
};
