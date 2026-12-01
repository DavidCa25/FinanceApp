import type { Category, NewCategory } from '@nido/application';
import type { CategoryId, Money } from '@nido/domain';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useContainer } from '@/composition/container-context';
import { queryKeys } from '@/shared/data/query-keys';
import { unwrap } from '@/shared/data/result-query';
import { saveTextFile } from '@/shared/platform/file-saver';

export const useCategoryActions = () => {
  const { closing } = useContainer();
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: queryKeys.categories });
  return {
    create: useMutation({
      mutationFn: ({ input, id }: { input: NewCategory; id?: CategoryId }) =>
        unwrap(closing.createCategory.execute(input, id)),
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: (category: Category) => unwrap(closing.removeCategory.execute(category)),
      onSuccess,
    }),
  };
};

export const useDebtPlan = () => {
  const { closing } = useContainer();
  return useMutation({ mutationFn: (monthly: Money) => unwrap(closing.debtPlan.execute(monthly)) });
};

const exportName = (today: string) => `nido-movimientos-${today}.csv`;

export const useExportCsv = () => {
  const container = useContainer();
  return useMutation({
    mutationFn: async () => {
      const csv = await unwrap(container.closing.exportCsv.execute());
      return saveTextFile(exportName(container.today().toISO()), csv);
    },
  });
};

export const useDeleteAccount = () => {
  const { closing } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (confirmation: string) => unwrap(closing.deleteAccount.execute(confirmation)),
    onSuccess: () => queryClient.clear(),
  });
};
