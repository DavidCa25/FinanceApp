import type { ProjectInput } from '@nido/application';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useContainer } from '@/composition/container-context';
import { queryKeys } from '@/shared/data/query-keys';
import { unwrap } from '@/shared/data/result-query';

export const useProjects = () => {
  const { projects } = useContainer();
  return useQuery({ queryKey: queryKeys.projects, queryFn: () => unwrap(projects.list.execute()) });
};

export const useProjectDetail = (id: string) => {
  const { projects } = useContainer();
  return useQuery({
    queryKey: queryKeys.project(id),
    queryFn: () => unwrap(projects.detail.execute(id)),
  });
};

export const useProjectActions = () => {
  const { projects } = useContainer();
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: queryKeys.projects });
  return {
    create: useMutation({
      mutationFn: (input: ProjectInput) => unwrap(projects.create.execute(input)),
      onSuccess,
    }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: string; input: ProjectInput }) =>
        unwrap(projects.update.execute(id, input)),
      onSuccess,
    }),
    archive: useMutation({
      mutationFn: (id: string) => unwrap(projects.archive.execute(id)),
      onSuccess,
    }),
  };
};
