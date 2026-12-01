import type { Category } from '@nido/application';
import type { BudgetConcept, BuiltInCategoryId } from '@nido/domain';
import type { IconName } from '@nido/ui';

/** Cómo se ve una categoría en selectores y listas: ícono y color de su cuadro. */
export interface CategoryAppearance {
  readonly icon: IconName;
  readonly color: string;
}

const BLUE = '#4C8DFF';
const ORANGE = '#FF9F43';
const PURPLE = '#9B7BFF';
const TEAL = '#2BC4B4';
const PINK = '#FF6B9A';
const SPROUT = '#8DBE2E';
const SLATE = '#7D8592';

const BUILT_IN: Readonly<Record<BuiltInCategoryId, CategoryAppearance>> = {
  home: { icon: 'home', color: BLUE },
  utilities: { icon: 'bolt', color: ORANGE },
  subscriptions: { icon: 'repeat', color: PURPLE },
  groceries: { icon: 'cart', color: TEAL },
  food: { icon: 'fork', color: ORANGE },
  'small-spend': { icon: 'coffee', color: PINK },
  transport: { icon: 'car', color: BLUE },
  shopping: { icon: 'bag', color: PURPLE },
  health: { icon: 'heart', color: PINK },
  fun: { icon: 'sparkle', color: ORANGE },
  gifts: { icon: 'gift', color: PINK },
  travel: { icon: 'plane', color: TEAL },
  savings: { icon: 'piggy', color: SPROUT },
  investment: { icon: 'chart', color: SPROUT },
  income: { icon: 'income', color: SPROUT },
  other: { icon: 'dots', color: SLATE },
};

/** Las categorías propias toman el color de su concepto del presupuesto. */
const BY_CONCEPT: Readonly<Record<BudgetConcept, string>> = {
  fixed: BLUE,
  variable: TEAL,
  savings: SPROUT,
  investment: SPROUT,
  vacation: TEAL,
  fun: ORANGE,
  health: PINK,
  gifts: PINK,
};

const isBuiltIn = (id: string): id is BuiltInCategoryId => id in BUILT_IN;

export const categoryAppearance = (
  category: Pick<Category, 'id' | 'concept'>,
): CategoryAppearance =>
  isBuiltIn(category.id)
    ? BUILT_IN[category.id]
    : { icon: 'tag', color: BY_CONCEPT[category.concept] };

/** Opciones listas para el selector de categoría, con su ícono y color. */
export const categoryOptions = (categories: readonly Category[]) =>
  categories.map((category) => ({
    value: category.id,
    label: category.name,
    ...categoryAppearance(category),
  }));
