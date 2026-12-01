import { BUDGET_CONCEPTS, type BudgetConcept } from '../categories/category';
import { Money, type MoneyError } from '../money/money';
import { ok, type Result } from '../shared/result';

/** Agrupación 50/30/20 adaptada: necesidades, gustos y futuro. */
export type BudgetGroup = 'needs' | 'wants' | 'future';

export const CONCEPT_GROUP: Readonly<Record<BudgetConcept, BudgetGroup>> = {
  fixed: 'needs',
  health: 'needs',
  variable: 'wants',
  fun: 'wants',
  gifts: 'wants',
  savings: 'future',
  investment: 'future',
  vacation: 'future',
};

/** Reparto sugerido en porcentaje (suma 100): 40 necesidades / 30 gustos / 30 futuro. */
export const SUGGESTED_PERCENTAGES: Readonly<Record<BudgetConcept, number>> = {
  fixed: 35,
  health: 5,
  variable: 15,
  fun: 10,
  gifts: 5,
  savings: 10,
  investment: 10,
  vacation: 10,
};

export type BudgetAllocation = Readonly<Record<BudgetConcept, Money>>;

/** Propone cuánto asignar a cada concepto a partir del ingreso del periodo, sin perder centavos. */
export const suggestAllocation = (periodIncome: Money): Result<BudgetAllocation, MoneyError> => {
  const parts = periodIncome.allocate(
    BUDGET_CONCEPTS.map((concept) => SUGGESTED_PERCENTAGES[concept]),
  );
  if (!parts.ok) return parts;
  const entries = BUDGET_CONCEPTS.map((concept, index) => [
    concept,
    parts.value[index] ?? Money.zero(),
  ]);
  return ok(Object.fromEntries(entries) as Record<BudgetConcept, Money>);
};

export interface ConceptProgress {
  readonly concept: BudgetConcept;
  readonly assigned: Money;
  readonly spent: Money;
  readonly remaining: Money;
  /** 0 a 1 (o más si se pasó). */
  readonly ratio: number;
  readonly overspent: boolean;
}

/** Compara lo asignado contra lo gastado en cada concepto. */
export const budgetProgress = (
  assigned: Partial<Record<BudgetConcept, Money>>,
  spent: Partial<Record<BudgetConcept, Money>>,
): ConceptProgress[] =>
  BUDGET_CONCEPTS.map((concept) => {
    const assignedAmount = assigned[concept] ?? Money.zero();
    const spentAmount = spent[concept] ?? Money.zero();
    const ratio = assignedAmount.isZero()
      ? spentAmount.isZero()
        ? 0
        : 1
      : spentAmount.cents / assignedAmount.cents;
    return {
      concept,
      assigned: assignedAmount,
      spent: spentAmount,
      remaining: assignedAmount.subtract(spentAmount),
      ratio,
      overspent: spentAmount.compareTo(assignedAmount) > 0,
    };
  });

/** Nombre de cada concepto para mostrarlo (avisos, reportes). */
export const CONCEPT_LABEL: Readonly<Record<BudgetConcept, string>> = {
  fixed: 'Fijos',
  variable: 'Variables',
  savings: 'Ahorro',
  investment: 'Inversión',
  vacation: 'Vacaciones',
  fun: 'Diversión',
  health: 'Salud',
  gifts: 'Regalos',
};
