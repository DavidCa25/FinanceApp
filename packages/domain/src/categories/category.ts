/** Conceptos de presupuesto (basados en el método 50/30/20 adaptado). */
export const BUDGET_CONCEPTS = [
  'fixed',
  'variable',
  'savings',
  'investment',
  'vacation',
  'fun',
  'health',
  'gifts',
] as const;
export type BudgetConcept = (typeof BUDGET_CONCEPTS)[number];

/** Catálogo de categorías; coincide con la tabla `categories` de la base de datos. */
export const CATEGORY_IDS = [
  'home',
  'utilities',
  'subscriptions',
  'groceries',
  'food',
  'small-spend',
  'transport',
  'shopping',
  'health',
  'fun',
  'gifts',
  'travel',
  'savings',
  'investment',
  'income',
  'other',
] as const;
export type BuiltInCategoryId = (typeof CATEGORY_IDS)[number];
/** Categoría creada por el hogar (ej. «Juliette», «Gasolina del trabajo»). */
export type CustomCategoryId = `custom-${string}`;
export type CategoryId = BuiltInCategoryId | CustomCategoryId;

const CUSTOM_CATEGORY_ID = /^custom-[0-9a-f-]{36}$/;

export const isCustomCategoryId = (value: string): value is CustomCategoryId =>
  CUSTOM_CATEGORY_ID.test(value);

export const isCategoryId = (value: string): value is CategoryId =>
  (CATEGORY_IDS as readonly string[]).includes(value) || isCustomCategoryId(value);

export const isBudgetConcept = (value: string): value is BudgetConcept =>
  (BUDGET_CONCEPTS as readonly string[]).includes(value);
