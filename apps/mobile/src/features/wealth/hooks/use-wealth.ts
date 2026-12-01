import type { AnnualExpenseInput, InvestmentInput } from '@nido/application';
import type { Money } from '@nido/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useContainer } from '@/composition/container-context';
import { useCurrentUser } from '@/features/auth';
import { queryKeys } from '@/shared/data/query-keys';
import { unwrap } from '@/shared/data/result-query';

export const useAnnualPlan = () => {
  const { wealth } = useContainer();
  const user = useCurrentUser();
  return useQuery({
    queryKey: queryKeys.annual,
    queryFn: () => unwrap(wealth.annualPlan.execute(user?.id ?? '')),
    enabled: Boolean(user),
  });
};

export const useAnnualActions = () => {
  const { wealth } = useContainer();
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: queryKeys.annual });
  return {
    save: useMutation({
      mutationFn: ({ input, id }: { input: AnnualExpenseInput; id?: string }) =>
        unwrap(wealth.saveAnnual.execute(input, id)),
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: (id: string) => unwrap(wealth.removeAnnual.execute(id)),
      onSuccess,
    }),
  };
};

export const useAguinaldoPlans = () => {
  const { wealth } = useContainer();
  return useMutation({ mutationFn: (amount: Money) => unwrap(wealth.aguinaldo.execute(amount)) });
};

export const useNetWorth = () => {
  const { wealth } = useContainer();
  return useQuery({
    queryKey: queryKeys.netWorth,
    queryFn: () => unwrap(wealth.netWorth.execute()),
  });
};

export const useInvestmentActions = () => {
  const { wealth } = useContainer();
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: queryKeys.netWorth });
  return {
    save: useMutation({
      mutationFn: ({ input, id }: { input: InvestmentInput; id?: string }) =>
        unwrap(wealth.saveInvestment.execute(input, id)),
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: (id: string) => unwrap(wealth.removeInvestment.execute(id)),
      onSuccess,
    }),
  };
};

export const useReports = () => {
  const { wealth } = useContainer();
  return useQuery({ queryKey: queryKeys.reports, queryFn: () => unwrap(wealth.reports.execute()) });
};

export const useDeductibles = () => {
  const { wealth } = useContainer();
  return useQuery({
    queryKey: queryKeys.deductibles,
    queryFn: () => unwrap(wealth.deductibles.execute()),
  });
};

export const useMoneyDates = () => {
  const { wealth } = useContainer();
  return useQuery({
    queryKey: queryKeys.moneyDates,
    queryFn: () => unwrap(wealth.moneyDates.execute()),
  });
};

export const useSaveMoneyDate = () => {
  const { wealth } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ agreements, id }: { agreements: string; id?: string }) =>
      unwrap(wealth.saveMoneyDate.execute(agreements, id)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.moneyDates }),
  });
};
