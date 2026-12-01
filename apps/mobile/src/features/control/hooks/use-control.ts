import type {
  InstallmentInput,
  PersonInput,
  RuleSettings,
  SubscriptionDecision,
} from '@nido/application';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useContainer } from '@/composition/container-context';
import { fetchPushPublicKey } from '@/shared/data/api-client';
import { queryKeys } from '@/shared/data/query-keys';
import { unwrap } from '@/shared/data/result-query';
import { pushClient } from '@/shared/platform/push-client';

const useInvalidate = (...keys: ReadonlyArray<readonly string[]>) => {
  const queryClient = useQueryClient();
  return () => Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
};

// ----------------------------------------------------------------- Meses sin intereses

export const useInstallments = () => {
  const { control } = useContainer();
  return useQuery({
    queryKey: queryKeys.installments,
    queryFn: () => unwrap(control.installments.execute()),
  });
};

export const useInstallmentActions = () => {
  const { control } = useContainer();
  const onSuccess = useInvalidate(queryKeys.installments);
  return {
    save: useMutation({
      mutationFn: ({ input, id }: { input: InstallmentInput; id?: string }) =>
        unwrap(control.saveInstallment.execute(input, id)),
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: (id: string) => unwrap(control.removeInstallment.execute(id)),
      onSuccess,
    }),
  };
};

// ----------------------------------------------------------------- Suscripciones

export const useSubscriptions = () => {
  const { control } = useContainer();
  return useQuery({
    queryKey: queryKeys.subscriptions,
    queryFn: () => unwrap(control.subscriptions.execute()),
  });
};

export const useDecideSubscription = () => {
  const { control } = useContainer();
  const onSuccess = useInvalidate(queryKeys.subscriptions);
  return useMutation({
    mutationFn: ({ merchant, decision }: { merchant: string; decision: SubscriptionDecision }) =>
      unwrap(control.decideSubscription.execute(merchant, decision)),
    onSuccess,
  });
};

// ----------------------------------------------------------------- Avisos

export const useAlerts = () => {
  const { control } = useContainer();
  return useQuery({ queryKey: queryKeys.alerts, queryFn: () => unwrap(control.alerts.execute()) });
};

export const useMarkAlertsRead = () => {
  const { control } = useContainer();
  const onSuccess = useInvalidate(queryKeys.alerts);
  return useMutation({
    mutationFn: (ids: readonly string[]) => unwrap(control.markAlertsRead.execute(ids)),
    onSuccess,
  });
};

export const useRuleSettings = () => {
  const { control } = useContainer();
  return useQuery({
    queryKey: queryKeys.ruleSettings,
    queryFn: () => unwrap(control.ruleSettings.execute()),
  });
};

export const useSaveRuleSettings = () => {
  const { control } = useContainer();
  const onSuccess = useInvalidate(queryKeys.ruleSettings);
  return useMutation({
    mutationFn: (settings: RuleSettings) => unwrap(control.saveRuleSettings.execute(settings)),
    onSuccess,
  });
};

const PUSH_STATUS_KEY = ['control', 'push-status'] as const;

/** Estado y activación de los avisos push en este dispositivo. */
export const usePushNotifications = () => {
  const { control, config } = useContainer();
  const onSuccess = useInvalidate(PUSH_STATUS_KEY);
  const status = useQuery({
    queryKey: PUSH_STATUS_KEY,
    queryFn: async () => ({
      supported: pushClient.isSupported(),
      enabled: (await pushClient.currentEndpoint()) !== null,
    }),
  });
  const enable = useMutation({
    mutationFn: async () => {
      const subscription = await pushClient.subscribe(await fetchPushPublicKey(config.apiUrl));
      return unwrap(control.enablePush.execute(subscription));
    },
    onSuccess,
  });
  const disable = useMutation({
    mutationFn: async () => {
      const endpoint = await pushClient.unsubscribe();
      return endpoint ? unwrap(control.disablePush.execute(endpoint)) : undefined;
    },
    onSuccess,
  });
  return { status, enable, disable };
};

// ----------------------------------------------------------------- Cumpleaños y calendario

export const useBirthdays = () => {
  const { control } = useContainer();
  return useQuery({
    queryKey: queryKeys.birthdays,
    queryFn: () => unwrap(control.birthdays.execute()),
  });
};

export const usePersonActions = () => {
  const { control } = useContainer();
  const onSuccess = useInvalidate(queryKeys.birthdays);
  return {
    save: useMutation({
      mutationFn: ({ input, id }: { input: PersonInput; id?: string }) =>
        unwrap(control.savePerson.execute(input, id)),
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: (id: string) => unwrap(control.removePerson.execute(id)),
      onSuccess,
    }),
  };
};

export const useCalendarLink = () => {
  const { control } = useContainer();
  return useMutation({ mutationFn: () => unwrap(control.calendarLink.execute()) });
};
