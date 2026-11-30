/** Llaves de caché. Invalidar un prefijo refresca todo lo que depende de él. */
export const queryKeys = {
  household: ['household'] as const,
  accounts: ['accounts'] as const,
  transactions: ['transactions'] as const,
  inbox: ['transactions', 'inbox'] as const,
  movements: (search: string) => ['transactions', 'list', search] as const,
  transaction: (id: string) => ['transactions', 'detail', id] as const,
  categories: ['categories'] as const,
  planning: ['planning'] as const,
  home: ['planning', 'home'] as const,
  budget: ['planning', 'budget'] as const,
  incomes: ['planning', 'incomes'] as const,
  paySchedule: ['planning', 'pay-schedule'] as const,
  goals: ['planning', 'goals'] as const,
  goal: (id: string) => ['planning', 'goals', id] as const,
  shortcuts: ['shortcuts'] as const,
};
