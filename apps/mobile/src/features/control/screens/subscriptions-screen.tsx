import type { DetectedSubscription } from '@nido/application';
import {
  Badge,
  Button,
  EmptyState,
  formatCurrency,
  ListRow,
  MoneyText,
  Screen,
  ScreenHeader,
  Section,
  Stack,
  Surface,
  Text,
} from '@nido/ui';
import { QueryState } from '@/shared/components/query-state';
import { formatIsoDate } from '@/shared/format/dates';
import { useDecideSubscription, useSubscriptions } from '../hooks/use-control';
import { strings, subscriptionKindLabel } from '../strings';

function SubscriptionCard({ subscription }: { readonly subscription: DetectedSubscription }) {
  const decide = useDecideSubscription();
  const cadence =
    subscription.cadence === 'monthly'
      ? strings.subscriptions.monthlyCadence
      : strings.subscriptions.yearlyCadence;
  return (
    <Surface padding="md" accessibilityLabel={subscription.merchant}>
      <Stack gap="xs">
        <Stack direction="row" justify="space-between" align="flex-start" gap="sm">
          <Stack fill gap="xxs">
            <Text variant="bodyStrong">{subscription.merchant}</Text>
            <Text variant="caption" tone="textSecondary">
              {`${cadence} · ${strings.subscriptions.next(formatIsoDate(subscription.nextExpected.toISO()))}`}
            </Text>
          </Stack>
          <MoneyText cents={subscription.amount.cents} />
        </Stack>
        <Badge label={subscriptionKindLabel[subscription.kind]} />
        <Stack direction="row" gap="xs">
          <Stack fill>
            <Button
              label={strings.subscriptions.cancelled}
              variant="secondary"
              onPress={() =>
                decide.mutate({ merchant: subscription.merchant, decision: 'cancelled' })
              }
              disabled={decide.isPending}
            />
          </Stack>
          <Stack fill>
            <Button
              label={strings.subscriptions.notSubscription}
              variant="ghost"
              onPress={() =>
                decide.mutate({ merchant: subscription.merchant, decision: 'ignored' })
              }
              disabled={decide.isPending}
            />
          </Stack>
        </Stack>
      </Stack>
    </Surface>
  );
}

/** Suscripciones y gastos anuales detectados solos a partir de los movimientos. */
export function SubscriptionsScreen({ onBack }: { readonly onBack: () => void }) {
  const subscriptions = useSubscriptions();
  const decide = useDecideSubscription();
  const data = subscriptions.data;
  return (
    <Screen>
      <ScreenHeader title={strings.subscriptions.title} onBack={onBack} />
      <QueryState query={subscriptions}>
        <Surface
          tone="emphasis"
          radius="xxl"
          padding="lg"
          accessibilityLabel={strings.subscriptions.monthly}
        >
          <Stack gap="xs">
            <Text tone="onEmphasis">{strings.subscriptions.monthly}</Text>
            <MoneyText cents={data?.monthlyTotal.cents ?? 0} variant="hero" tone="onEmphasis" />
          </Stack>
        </Surface>
        {(data?.active ?? []).length === 0 ? (
          <EmptyState
            icon="wallet"
            title={strings.subscriptions.emptyTitle}
            body={strings.subscriptions.emptyBody}
          />
        ) : (
          <Stack gap="sm">
            {(data?.active ?? []).map((subscription) => (
              <SubscriptionCard key={subscription.merchantKey} subscription={subscription} />
            ))}
          </Stack>
        )}
        {(data?.ignored ?? []).length > 0 ? (
          <Section title={strings.subscriptions.hidden} card>
            {(data?.ignored ?? []).map((subscription) => (
              <ListRow
                key={subscription.merchantKey}
                title={subscription.merchant}
                subtitle={formatCurrency(subscription.amount.cents)}
                trailing={
                  <Button
                    label={strings.subscriptions.restore}
                    variant="ghost"
                    onPress={() =>
                      decide.mutate({ merchant: subscription.merchant, decision: 'keep' })
                    }
                  />
                }
              />
            ))}
          </Section>
        ) : null}
      </QueryState>
    </Screen>
  );
}
