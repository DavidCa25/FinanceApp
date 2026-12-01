import {
  Badge,
  Button,
  EmptyState,
  ListRow,
  Screen,
  ScreenHeader,
  Stack,
  Surface,
  Text,
} from '@nido/ui';
import { useEffect } from 'react';
import { QueryState } from '@/shared/components/query-state';
import { errorMessage } from '@/shared/data/result-query';
import { formatShortDate } from '@/shared/format/dates';
import { useAlerts, useMarkAlertsRead, usePushNotifications } from '../hooks/use-control';
import { severityLabel, strings } from '../strings';

function PushToggle() {
  const { status, enable, disable } = usePushNotifications();
  if (!status.data) return null;
  if (!status.data.supported) {
    return (
      <Text variant="caption" tone="textSecondary">
        {strings.alerts.pushUnsupported}
      </Text>
    );
  }
  const error = enable.error ?? disable.error;
  return (
    <Surface padding="md">
      <Stack gap="xs">
        <ListRow
          title={strings.alerts.pushTitle}
          subtitle={status.data.enabled ? strings.alerts.pushOn : undefined}
          trailing={
            status.data.enabled ? (
              <Button
                label={strings.alerts.disable}
                variant="ghost"
                onPress={() => disable.mutate()}
                loading={disable.isPending}
              />
            ) : (
              <Button
                label={strings.alerts.enable}
                variant="inverse"
                onPress={() => enable.mutate()}
                loading={enable.isPending}
              />
            )
          }
        />
        {error ? (
          <Text tone="danger" accessibilityRole="alert">
            {errorMessage(error)}
          </Text>
        ) : null}
      </Stack>
    </Surface>
  );
}

/** Avisos por reglas de libros: crédito, límite, hormiga, MSI, suscripciones y pagos. */
export function AlertsScreen({
  onBack,
  onOpenRules,
}: {
  readonly onBack: () => void;
  readonly onOpenRules: () => void;
}) {
  const alerts = useAlerts();
  const markRead = useMarkAlertsRead();
  const unreadIds = (alerts.data ?? []).filter((alert) => !alert.read).map((alert) => alert.id);
  const unreadKey = unreadIds.join(',');

  // Al abrir la pantalla, lo nuevo queda como leído.
  useEffect(() => {
    if (unreadKey) markRead.mutate(unreadKey.split(','));
  }, [unreadKey, markRead.mutate]);

  return (
    <Screen>
      <ScreenHeader
        title={strings.alerts.title}
        onBack={onBack}
        trailing={<Button label={strings.alerts.rules} variant="ghost" onPress={onOpenRules} />}
      />
      <PushToggle />
      <QueryState query={alerts}>
        {(alerts.data ?? []).length === 0 ? (
          <EmptyState
            icon="bell"
            title={strings.alerts.emptyTitle}
            body={strings.alerts.emptyBody}
          />
        ) : (
          <Stack gap="sm">
            {(alerts.data ?? []).map((alert) => (
              <Surface key={alert.id} padding="md" accessibilityLabel={alert.title}>
                <Stack gap="xs">
                  <Stack direction="row" justify="space-between" align="center">
                    <Badge
                      label={severityLabel[alert.severity]}
                      tone={alert.severity === 'danger' ? 'danger' : 'neutral'}
                    />
                    <Text variant="caption" tone="textSecondary">
                      {formatShortDate(alert.createdAt)}
                    </Text>
                  </Stack>
                  <Text variant="bodyStrong">{alert.title}</Text>
                  <Text tone="textSecondary">{alert.body}</Text>
                </Stack>
              </Surface>
            ))}
          </Stack>
        )}
      </QueryState>
    </Screen>
  );
}
