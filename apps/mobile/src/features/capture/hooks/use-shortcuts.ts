import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useContainer } from '@/composition/container-context';
import { queryKeys } from '@/shared/data/query-keys';
import { unwrap } from '@/shared/data/result-query';

export const useShortcutTokens = () => {
  const { shortcuts } = useContainer();
  return useQuery({
    queryKey: queryKeys.shortcuts,
    queryFn: () => unwrap(shortcuts.list.execute()),
  });
};

export const useShortcutActions = () => {
  const { shortcuts } = useContainer();
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: queryKeys.shortcuts });
  return {
    create: useMutation({
      mutationFn: (device: string) => unwrap(shortcuts.create.execute(device)),
      onSuccess,
    }),
    revoke: useMutation({
      mutationFn: (id: string) => unwrap(shortcuts.revoke.execute(id)),
      onSuccess,
    }),
  };
};

/** Base de la API a la que apuntan los atajos. */
export const useApiUrl = () => useContainer().config.apiUrl;
