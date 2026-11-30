import type { Category, Transaction } from '@nido/application';
import { Badge, Button, MoneyText, Stack, Surface, Text } from '@nido/ui';
import { formatDayLabel, formatTime } from '@/shared/format/dates';
import { sourceLabel, strings } from '../strings';

export interface InboxCardProps {
  readonly transaction: Transaction;
  readonly categories: readonly Category[];
  readonly onConfirm: () => void;
  readonly onChange: () => void;
  readonly onDiscard: () => void;
  readonly busy: boolean;
}

/** Tarjeta de un gasto que llegó solo: se acepta con un toque o se corrige. */
export function InboxCard({
  transaction,
  categories,
  onConfirm,
  onChange,
  onDiscard,
  busy,
}: InboxCardProps) {
  const category = categories.find((candidate) => candidate.id === transaction.categoryId);
  const when = `${formatDayLabel(transaction.occurredAt)} ${formatTime(transaction.occurredAt)}`;
  const place = transaction.location?.label;
  return (
    <Surface padding="md" accessibilityLabel={`${transaction.merchant}, pendiente`}>
      <Stack gap="sm">
        <Stack direction="row" justify="space-between" align="flex-start" gap="sm">
          <Stack fill gap="xxs">
            <Text variant="bodyStrong">{transaction.merchant}</Text>
            <Text variant="caption" tone="textSecondary">
              {[when, place].filter(Boolean).join(' · ')}
            </Text>
          </Stack>
          <MoneyText cents={transaction.amount.cents} />
        </Stack>
        <Stack direction="row" gap="xs" wrap>
          <Badge label={sourceLabel[transaction.source]} />
          <Badge
            label={category?.name ?? strings.inbox.uncategorized}
            tone={category ? 'success' : 'neutral'}
          />
        </Stack>
        <Stack direction="row" gap="xs">
          <Stack fill>
            <Button
              label={strings.inbox.correct}
              icon="check"
              variant="inverse"
              onPress={onConfirm}
              disabled={busy}
            />
          </Stack>
          <Stack fill>
            <Button
              label={strings.inbox.change}
              variant="secondary"
              onPress={onChange}
              disabled={busy}
            />
          </Stack>
        </Stack>
        <Button label={strings.inbox.discard} variant="ghost" onPress={onDiscard} disabled={busy} />
      </Stack>
    </Surface>
  );
}
