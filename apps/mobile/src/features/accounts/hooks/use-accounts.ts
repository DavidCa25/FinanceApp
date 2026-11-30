import type { AccountInput } from '@nido/application';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useContainer } from '@/composition/container-context';
import { queryKeys } from '@/shared/data/query-keys';
import { unwrap } from '@/shared/data/result-query';

export const useAccountsOverview = () => {
  const { accounts } = useContainer();
  return useQuery({
    queryKey: queryKeys.accounts,
    queryFn: () => unwrap(accounts.overview.execute()),
  });
};

export const useSaveAccount = () => {
  const { accounts } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, id }: { input: AccountInput; id?: string }) =>
      unwrap(accounts.save.execute(input, id)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.accounts }),
  });
};

export const useArchiveAccount = () => {
  const { accounts } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(accounts.archive.execute(id)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.accounts }),
  });
};
