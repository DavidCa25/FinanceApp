import type { GoalChanges, GoalInput, IncomeInput } from '@nido/application';
import type { BudgetConcept, Money, PayScheduleRecord } from '@nido/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useContainer } from '@/composition/container-context';
import { useCurrentUser } from '@/features/auth';
import { queryKeys } from '@/shared/data/query-keys';
import { unwrap } from '@/shared/data/result-query';

const useInvalidatePlanning = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.planning });
};

const useUserId = () => useCurrentUser()?.id ?? '';

export const useHomeSummary = () => {
  const { planning } = useContainer();
  const userId = useUserId();
  return useQuery({
    queryKey: queryKeys.home,
    queryFn: () => unwrap(planning.homeSummary.execute(userId)),
    enabled: !!userId,
  });
};

export const useIncomes = () => {
  const { planning } = useContainer();
  return useQuery({
    queryKey: queryKeys.incomes,
    queryFn: () => unwrap(planning.listIncomes.execute()),
  });
};

export const useIncomeActions = () => {
  const { planning } = useContainer();
  const onSuccess = useInvalidatePlanning();
  return {
    save: useMutation({
      mutationFn: ({ input, id }: { input: IncomeInput; id?: string }) =>
        unwrap(planning.saveIncome.execute(input, id)),
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: (id: string) => unwrap(planning.removeIncome.execute(id)),
      onSuccess,
    }),
  };
};

export const useMyPaySchedule = () => {
  const { planning } = useContainer();
  const userId = useUserId();
  return useQuery({
    queryKey: queryKeys.paySchedule,
    queryFn: () => unwrap(planning.myPaySchedule.execute(userId)),
    enabled: !!userId,
  });
};

export const useSavePaySchedule = () => {
  const { planning } = useContainer();
  const onSuccess = useInvalidatePlanning();
  return useMutation({
    mutationFn: (record: Omit<PayScheduleRecord, 'effectiveFrom' | 'effectiveTo'>) =>
      unwrap(planning.savePaySchedule.execute(record)),
    onSuccess,
  });
};

export const useBudgetOverview = () => {
  const { planning } = useContainer();
  const userId = useUserId();
  return useQuery({
    queryKey: queryKeys.budget,
    queryFn: () => unwrap(planning.budgetOverview.execute(userId)),
    enabled: !!userId,
  });
};

export const useSaveBudget = () => {
  const { planning } = useContainer();
  const onSuccess = useInvalidatePlanning();
  return useMutation({
    mutationFn: (allocations: Partial<Record<BudgetConcept, Money>>) =>
      unwrap(planning.saveBudget.execute(allocations)),
    onSuccess,
  });
};

export const useGoals = () => {
  const { planning } = useContainer();
  const userId = useUserId();
  return useQuery({
    queryKey: queryKeys.goals,
    queryFn: () => unwrap(planning.listGoals.execute(userId)),
    enabled: !!userId,
  });
};

export const useGoalPlan = (goalId: string) => {
  const { planning } = useContainer();
  const userId = useUserId();
  return useQuery({
    queryKey: queryKeys.goal(goalId),
    queryFn: () => unwrap(planning.planGoal.execute(goalId, userId)),
    enabled: !!userId,
  });
};

export const useGoalActions = () => {
  const { planning } = useContainer();
  const onSuccess = useInvalidatePlanning();
  return {
    create: useMutation({
      mutationFn: (input: GoalInput) => unwrap(planning.createGoal.execute(input)),
      onSuccess,
    }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: string; input: GoalChanges }) =>
        unwrap(planning.updateGoal.execute(id, input)),
      onSuccess,
    }),
    contribute: useMutation({
      mutationFn: ({ goalId, amount }: { goalId: string; amount: Money }) =>
        unwrap(planning.addContribution.execute(goalId, amount)),
      onSuccess,
    }),
    removeContribution: useMutation({
      mutationFn: (contributionId: string) =>
        unwrap(planning.removeContribution.execute(contributionId)),
      onSuccess,
    }),
    archive: useMutation({
      mutationFn: (id: string) => unwrap(planning.archiveGoal.execute(id)),
      onSuccess,
    }),
  };
};
