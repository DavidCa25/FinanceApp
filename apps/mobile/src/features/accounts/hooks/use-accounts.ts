import type { Account, AccountInput } from '@nido/application';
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

/** Liga temporal de la foto de una tarjeta (si tiene). */
export const useCardPhotoUrl = (path: string | undefined) => {
  const { accounts } = useContainer();
  return useQuery({
    queryKey: ['card-photo', path ?? ''],
    queryFn: () => unwrap(accounts.photoUrl.execute(path ?? '')),
    enabled: Boolean(path),
    staleTime: 30 * 60 * 1000,
  });
};

/** Poner o quitar la foto de la tarjeta real como su diseño. */
export const useCardPhotoActions = () => {
  const { accounts } = useContainer();
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: queryKeys.accounts });
  return {
    set: useMutation({
      mutationFn: ({ account, jpeg }: { account: Account; jpeg: Uint8Array }) =>
        unwrap(accounts.setPhoto.execute(account, jpeg)),
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: (account: Account) => unwrap(accounts.removePhoto.execute(account)),
      onSuccess,
    }),
  };
};
