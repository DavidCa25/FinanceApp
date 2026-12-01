import type { StoredTip } from '@nido/application';
import type { TipFeedback } from '@nido/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useContainer } from '@/composition/container-context';
import { useCurrentUser } from '@/features/auth';
import { queryKeys } from '@/shared/data/query-keys';
import { unwrap } from '@/shared/data/result-query';

export const useTodayTip = () => {
  const { advisor } = useContainer();
  const user = useCurrentUser();
  return useQuery({
    queryKey: queryKeys.todayTip,
    queryFn: () => unwrap(advisor.todayTip.execute(user?.id ?? '')),
    enabled: Boolean(user),
  });
};

export const useAdvisorOverview = () => {
  const { advisor } = useContainer();
  const user = useCurrentUser();
  return useQuery({
    queryKey: queryKeys.advisor,
    queryFn: () => unwrap(advisor.overview.execute(user?.id ?? '')),
    enabled: Boolean(user),
  });
};

/** Responder un consejo entrena al consejero: cambia lo que sugiere después. */
export const useAnswerTip = () => {
  const { advisor } = useContainer();
  const user = useCurrentUser();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tip, feedback }: { tip: StoredTip; feedback: TipFeedback }) =>
      unwrap(advisor.answer.execute(tip, feedback, user?.id ?? '')),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.todayTip }),
  });
};

export const useAppUrls = () => {
  const { config } = useContainer();
  return { apiUrl: config.apiUrl, siteUrl: config.siteUrl };
};
