import { Button, EmptyState, Screen, ScreenHeader, Stack } from '@nido/ui';
import { QueryState } from '@/shared/components/query-state';
import { InboxCard } from '../components/inbox-card';
import { useCategories, useInbox, useInboxActions } from '../hooks/use-transactions';
import { strings } from '../strings';

export function InboxScreen({
  onOpenTransaction,
}: {
  readonly onOpenTransaction: (id: string) => void;
}) {
  const inbox = useInbox();
  const categories = useCategories();
  const { confirm, confirmAll, discard } = useInboxActions();
  const items = inbox.data ?? [];
  const busy = confirm.isPending || confirmAll.isPending || discard.isPending;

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
              />
            ))}
          </Stack>
        )}
      </QueryState>
    </Screen>
  );
}
