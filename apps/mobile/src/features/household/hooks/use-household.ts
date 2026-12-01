import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useContainer } from '@/composition/container-context';
import { queryKeys } from '@/shared/data/query-keys';
import { unwrap } from '@/shared/data/result-query';

export const useHousehold = () => {
  const { household } = useContainer();
  return useQuery({
    queryKey: queryKeys.household,
    queryFn: () => unwrap(household.getMine.execute()),
  });
};

/** Crear o unirse: al terminar, todo lo del hogar se vuelve a cargar. */
export const useHouseholdSetup = () => {
  const { household } = useContainer();
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries();
  const create = useMutation({
    mutationFn: (name: string) => unwrap(household.create.execute(name)),
    onSuccess,
  });
  const join = useMutation({
    mutationFn: (code: string) => unwrap(household.join.execute(code)),
    onSuccess,
  });
  return { create, join };
};

/** Unirse al hogar de la pareja llevando sus datos: después cambia todo, así que se recarga todo. */
export const useMoveToPartnerHousehold = () => {
  const { household } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => unwrap(household.moveToPartner.execute(code)),
    onSuccess: () => queryClient.invalidateQueries(),
  });
};

/** Cambiar el nombre del hogar. */
export const useRenameHousehold = () => {
  const { household } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => unwrap(household.rename.execute(name)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.household }),
  });
};

export const useCreateInvite = () => {
  const { household } = useContainer();
  return useMutation({ mutationFn: () => unwrap(household.createInvite.execute()) });
};
