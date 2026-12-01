import { Button, EmptyState, Screen, ScreenHeader, Section, Stack, Text } from '@nido/ui';
import { UnrecognizedCard, useDiscardEvent, useUnrecognizedEvents } from '@/features/capture';
import { QueryState } from '@/shared/components/query-state';
import { InboxCard } from '../components/inbox-card';
import { usePendingUploads } from '../hooks/use-offline-sync';
import { useCategories, useInbox, useInboxActions } from '../hooks/use-transactions';
import { strings } from '../strings';

function UnrecognizedSection({ onTeach }: { readonly onTeach: (eventId: string) => void }) {
  const events = useUnrecognizedEvents();
  const discard = useDiscardEvent();
  const items = events.data ?? [];
  if (items.length === 0) return null;
  return (
    <Section title={strings.inbox.toTeach}>
      <Stack gap="sm">
        <Text variant="caption" tone="textSecondary">
          {strings.inbox.toTeachHint}
        </Text>
        {items.map((event) => (
          <UnrecognizedCard
            key={event.id}
            event={event}
            busy={discard.isPending}
            onTeach={() => onTeach(event.id)}
            onDiscard={() => discard.mutate(event.id)}
          />
        ))}
      </Stack>
    </Section>
  );
}

export function InboxScreen({
  onOpenTransaction,
  onTeach,
}: {
  readonly onOpenTransaction: (id: string) => void;
  readonly onTeach: (eventId: string) => void;
}) {
  const inbox = useInbox();
  const categories = useCategories();
  const { confirm, confirmAll, discard, resolveDuplicate } = useInboxActions();
  const items = inbox.data ?? [];
  const pendingUploads = usePendingUploads().data?.length ?? 0;
  const busy =
    confirm.isPending || confirmAll.isPending || discard.isPending || resolveDuplicate.isPending;

  return (
    <Screen>
      <ScreenHeader
        title={strings.inbox.title}
        subtitle={strings.inbox.pending(items.length)}
        trailing={
          items.length > 1 ? (
            <Button
              label={strings.inbox.acceptAll}
              variant="inverse"
              onPress={() => confirmAll.mutate()}
              disabled={busy}
            />
          ) : null
        }
      />
      {pendingUploads > 0 ? (
        <Text variant="caption" tone="textSecondary">
          {strings.inbox.waitingSignal(pendingUploads)}
        </Text>
      ) : null}
      <QueryState query={inbox}>
        {items.length === 0 ? (
          <EmptyState
            icon="check"
            title={strings.inbox.emptyTitle}
            body={strings.inbox.emptyBody}
          />
        ) : (
          <Stack gap="sm">
            {items.map((transaction) => (
              <InboxCard
                key={transaction.id}
                transaction={transaction}
                categories={categories.data ?? []}
                busy={busy}
                onConfirm={() => confirm.mutate({ id: transaction.id })}
                onChange={() => onOpenTransaction(transaction.id)}
                onDiscard={() => discard.mutate(transaction.id)}
                onResolveDuplicate={(isSameCharge) =>
                  resolveDuplicate.mutate({ id: transaction.id, isSameCharge })
                }
              />
            ))}
          </Stack>
        )}
      </QueryState>
      <UnrecognizedSection onTeach={onTeach} />
    </Screen>
  );
}
