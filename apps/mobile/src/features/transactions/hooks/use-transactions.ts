import type { QuickEntryInput, TransactionChanges } from '@nido/application';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useContainer } from '@/composition/container-context';
import { queryKeys } from '@/shared/data/query-keys';
import { unwrap } from '@/shared/data/result-query';

/** Cualquier cambio de movimientos afecta saldos, presupuesto y tarjetas. */
const useInvalidateMoney = () => {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions }),
      queryClient.invalidateQueries({ queryKey: queryKeys.planning }),
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts }),
    ]);
};

export const useCategories = () => {
  const { transactions } = useContainer();
  return useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => unwrap(transactions.categories.execute()),
    staleTime: Number.POSITIVE_INFINITY,
  });
};

export const useInbox = () => {
  const { transactions } = useContainer();
  return useQuery({
    queryKey: queryKeys.inbox,
    queryFn: () => unwrap(transactions.listInbox.execute()),
  });
};

export const useInboxActions = () => {
  const { transactions } = useContainer();
  const onSuccess = useInvalidateMoney();
  return {
    confirm: useMutation({
      mutationFn: ({ id, changes }: { id: string; changes?: TransactionChanges }) =>
        unwrap(transactions.confirm.execute(id, changes)),
      onSuccess,
    }),
    confirmAll: useMutation({
      mutationFn: () => unwrap(transactions.confirmAll.execute()),
      onSuccess,
    }),
    discard: useMutation({
      mutationFn: (id: string) => unwrap(transactions.discard.execute(id)),
      onSuccess,
    }),
    resolveDuplicate: useMutation({
      mutationFn: ({ id, isSameCharge }: { id: string; isSameCharge: boolean }) =>
        unwrap(transactions.resolveDuplicate.execute(id, isSameCharge)),
      onSuccess,
    }),
  };
};

export const useMovements = (search: string) => {
  const { transactions } = useContainer();
  return useQuery({
    queryKey: queryKeys.movements(search),
    queryFn: () => unwrap(transactions.list.execute(search ? { search } : {})),
    // Mientras se escribe, se conserva la lista anterior en vez de mostrar «cargando».
    placeholderData: keepPreviousData,
  });
};

export const useTransaction = (id: string) => {
  const { transactions } = useContainer();
  return useQuery({
    queryKey: queryKeys.transaction(id),
    queryFn: () => unwrap(transactions.get.execute(id)),
  });
};

export const useUpdateTransaction = () => {
  const { transactions } = useContainer();
  const onSuccess = useInvalidateMoney();
  return useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: TransactionChanges }) =>
      unwrap(transactions.update.execute(id, changes)),
    onSuccess,
  });
};

export const useQuickEntry = () => {
  const { transactions } = useContainer();
  const onSuccess = useInvalidateMoney();
  return useMutation({
    mutationFn: (input: QuickEntryInput) => unwrap(transactions.quickEntry.execute(input)),
    onSuccess,
    // Sin señal también se intenta: si falla por red, se guarda en la bandeja de salida del iPhone.
    networkMode: 'always',
  });
};
