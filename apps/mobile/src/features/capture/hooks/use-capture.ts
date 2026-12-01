import type { UnrecognizedEvent } from '@nido/application';
import type { TemplateMarks } from '@nido/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useContainer } from '@/composition/container-context';
import { queryKeys } from '@/shared/data/query-keys';
import { unwrap } from '@/shared/data/result-query';

export const useUnrecognizedEvents = () => {
  const { capture } = useContainer();
  return useQuery({
    queryKey: queryKeys.unrecognized,
    queryFn: () => unwrap(capture.listUnrecognized.execute()),
  });
};

export const useDiscardEvent = () => {
  const { capture } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(capture.discardEvent.execute(id)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.unrecognized }),
  });
};

/** Enseñar un formato rescata avisos y crea pendientes: se refresca toda la bandeja. */
export const useTeachFormat = () => {
  const { capture } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ event, marks }: { event: UnrecognizedEvent; marks: TemplateMarks }) =>
      unwrap(capture.teach.execute(event, marks)),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.transactions }),
        queryClient.invalidateQueries({ queryKey: queryKeys.templates }),
      ]),
  });
};

export const useLearnedTemplates = () => {
  const { capture } = useContainer();
  return useQuery({
    queryKey: queryKeys.templates,
    queryFn: () => unwrap(capture.listTemplates.execute()),
  });
};

export const useForgetTemplate = () => {
  const { capture } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(capture.forgetTemplate.execute(id)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.templates }),
  });
};
