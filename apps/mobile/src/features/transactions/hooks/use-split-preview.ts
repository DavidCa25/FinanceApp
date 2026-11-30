import type { Transaction } from '@nido/application';
import { Money, type SplitMode, type SplitShares, splitExpense } from '@nido/domain';
import { useQuery } from '@tanstack/react-query';
import { useContainer } from '@/composition/container-context';
import { queryKeys } from '@/shared/data/query-keys';
import { unwrap } from '@/shared/data/result-query';

const sumFor = (
  incomes: ReadonlyArray<{ userId: string; amount: Money; kind: string }>,
  predicate: (userId: string) => boolean,
) =>
  incomes
    .filter((income) => income.kind === 'fixed' && predicate(income.userId))
    .reduce((total, income) => total.add(income.amount), Money.zero());

/** Cuánto le toca a cada quien según el modo de reparto (proporcional usa los ingresos del hogar). */
export const useSplitPreview = (
  transaction: Transaction | undefined,
  mode: SplitMode,
): SplitShares | null => {
  const { planning } = useContainer();
  const incomes = useQuery({
    queryKey: queryKeys.incomes,
    queryFn: () => unwrap(planning.listIncomes.execute()),
  });
  if (!transaction) return null;
  const all = incomes.data ?? [];
  const shares = splitExpense(transaction.amount, mode, {
    payerIncome: sumFor(all, (userId) => userId === transaction.paidBy),
    partnerIncome: sumFor(all, (userId) => userId !== transaction.paidBy),
  });
  return shares.ok ? shares.value : null;
};
