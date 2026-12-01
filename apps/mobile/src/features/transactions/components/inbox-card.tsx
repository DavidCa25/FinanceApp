import type { Category, Transaction } from '@nido/application';
import { Badge, Button, MoneyText, Stack, Surface, Text } from '@nido/ui';
import { formatDayLabel, formatTime } from '@/shared/format/dates';
import { kindLabel, sourceLabel, strings } from '../strings';

export interface InboxCardProps {
  readonly transaction: Transaction;
  readonly categories: readonly Category[];
  readonly onConfirm: () => void;
  readonly onChange: () => void;
  readonly onDiscard: () => void;
  readonly onResolveDuplicate: (isSameCharge: boolean) => void;
  readonly busy: boolean;
}

const CENTS_PER_UNIT = 100;

const foreignLabel = (original: { cents: number; currency: string }): string =>
  `${original.currency} ${(original.cents / CENTS_PER_UNIT).toFixed(2)}`;

/** Tarjeta de un gasto que llegó solo: se acepta con un toque o se corrige. */
export function InboxCard({
  transaction,
  categories,
  onConfirm,
  onChange,
  onDiscard,
  onResolveDuplicate,
  busy,
}: InboxCardProps) {
  const original = transaction.capture?.originalAmount ?? null;
  const isDuplicate = Boolean(transaction.capture?.possibleDuplicateOf);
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
          {original ? (
            <Text variant="bodyStrong">{foreignLabel(original)}</Text>
          ) : (
            <MoneyText cents={transaction.amount.cents} />
          )}
        </Stack>
        <Stack direction="row" gap="xs" wrap>
          <Badge label={sourceLabel[transaction.source]} />
          {transaction.kind === 'refund' ? (
            <Badge label={strings.inbox.refund} tone="success" />
          ) : null}
          {transaction.kind === 'transfer' ? <Badge label={kindLabel.transfer} /> : null}
          {isDuplicate ? <Badge label={strings.inbox.possibleDuplicate} tone="danger" /> : null}
          <Badge
            label={category?.name ?? strings.inbox.uncategorized}
            tone={category ? 'success' : 'neutral'}
          />
        </Stack>
        {original ? (
          <Text variant="caption" tone="textSecondary">
            {strings.inbox.foreign(foreignLabel(original))}
          </Text>
        ) : null}
        {isDuplicate ? (
          <Stack gap="xs">
            <Text variant="caption" tone="textSecondary">
              {strings.inbox.duplicateQuestion}
            </Text>
            <Stack direction="row" gap="xs">
              <Stack fill>
                <Button
                  label={strings.inbox.sameCharge}
                  variant="secondary"
                  onPress={() => onResolveDuplicate(true)}
                  disabled={busy}
                />
              </Stack>
              <Stack fill>
                <Button
                  label={strings.inbox.differentCharge}
                  variant="secondary"
                  onPress={() => onResolveDuplicate(false)}
                  disabled={busy}
                />
              </Stack>
            </Stack>
          </Stack>
        ) : null}
        <Stack direction="row" gap="xs">
          <Stack fill>
            <Button
              label={original ? strings.inbox.confirmInPesos : strings.inbox.correct}
              icon="check"
              variant="inverse"
              onPress={original ? onChange : onConfirm}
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
