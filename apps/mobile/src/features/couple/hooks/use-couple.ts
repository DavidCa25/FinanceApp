import type { LoanInput } from '@nido/application';
import type { Money } from '@nido/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useContainer } from '@/composition/container-context';
import { queryKeys } from '@/shared/data/query-keys';
import { unwrap } from '@/shared/data/result-query';

export const useCoupleBalance = () => {
  const { couple } = useContainer();
  return useQuery({ queryKey: queryKeys.couple, queryFn: () => unwrap(couple.balance.execute()) });
};

export const useSettle = () => {
  const { couple } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { fromUser: string; toUser: string; amount: Money }) =>
      unwrap(couple.settle.execute(input)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.couple }),
  });
};

export const useRemoveSettlement = () => {
  const { couple } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(couple.removeSettlement.execute(id)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.couple }),
  });
};

export const useLoans = () => {
  const { couple } = useContainer();
  return useQuery({ queryKey: queryKeys.loans, queryFn: () => unwrap(couple.loans.execute()) });
};

export const useLoanActions = () => {
  const { couple } = useContainer();
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: queryKeys.loans });
  return {
    save: useMutation({
      mutationFn: ({ input, id }: { input: LoanInput; id?: string }) =>
        unwrap(couple.saveLoan.execute(input, id)),
      onSuccess,
    }),
    undoPayment: useMutation({
      mutationFn: (paymentId: string) => unwrap(couple.removeLoanPayment.execute(paymentId)),
      onSuccess,
    }),
    pay: useMutation({
      mutationFn: ({ id, amount }: { id: string; amount: Money }) =>
        unwrap(couple.addLoanPayment.execute(id, amount)),
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: (id: string) => unwrap(couple.removeLoan.execute(id)),
      onSuccess,
    }),
  };
};
