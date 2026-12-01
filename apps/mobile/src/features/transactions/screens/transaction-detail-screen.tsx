import type { DeductibleKind, Transaction, TransactionChanges } from '@nido/application';
import type { CategoryId, SplitMode } from '@nido/domain';
import {
  Button,
  ChipGroup,
  formatCurrency,
  MoneyText,
  Screen,
  ScreenHeader,
  Stack,
  Surface,
  Text,
  TextField,
} from '@nido/ui';
import { useState } from 'react';
import { QueryState } from '@/shared/components/query-state';
import { errorMessage } from '@/shared/data/result-query';
import { formatDayLabel, formatTime } from '@/shared/format/dates';
import { useSplitPreview } from '../hooks/use-split-preview';
import {
  useCategories,
  useInboxActions,
  useTransaction,
  useUpdateTransaction,
} from '../hooks/use-transactions';
import {
  deductibleOptions,
  sourceLabel,
  splitOptions,
  strings,
  visibilityOptions,
} from '../strings';

function TransactionEditor({
  transaction,
  onDone,
}: {
  readonly transaction: Transaction;
  readonly onDone: () => void;
}) {
  const categories = useCategories();
  const update = useUpdateTransaction();
  const { confirm } = useInboxActions();
  const [categoryId, setCategoryId] = useState<CategoryId | null>(transaction.categoryId);
  const [split, setSplit] = useState<SplitMode>(transaction.split);
  const [visibility, setVisibility] = useState(transaction.visibility);
  const [note, setNote] = useState(transaction.note ?? '');
  const shares = useSplitPreview(transaction, split);

  const [deductible, setDeductible] = useState<DeductibleKind | 'none'>(
    transaction.deductibleKind ?? 'none',
  );
  const changes: TransactionChanges = {
    categoryId,
    split,
    visibility,
    note: note.trim() || null,
    deductibleKind: deductible === 'none' ? null : deductible,
  };
  const isPending = transaction.status === 'pending';
  const mutation = isPending ? confirm : update;
  const submit = () =>
    isPending
      ? confirm.mutate({ id: transaction.id, changes }, { onSuccess: onDone })
      : update.mutate({ id: transaction.id, changes }, { onSuccess: onDone });

  const categoryOptions = (categories.data ?? []).map((category) => ({
    value: category.id,
    label: category.name,
  }));

  return (
    <Stack gap="md">
      <Stack align="center" gap="xxs">
        <Text tone="textSecondary">
          {`${transaction.merchant} · ${formatDayLabel(transaction.occurredAt)} ${formatTime(transaction.occurredAt)}`}
        </Text>
        <MoneyText cents={transaction.amount.cents} variant="hero" />
        <Text variant="caption" tone="textSecondary">
          {[sourceLabel[transaction.source], transaction.location?.label]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </Stack>

      <Stack gap="xs">
        <Text variant="label" tone="textSecondary">
          {strings.quickEntry.category}
        </Text>
        <ChipGroup
          accessibilityLabel={strings.quickEntry.category}
          options={categoryOptions}
          value={categoryId}
          onChange={setCategoryId}
        />
      </Stack>
      {transaction.kind === 'expense' ? (
        <Stack gap="xs">
          <Text variant="label" tone="textSecondary">
            {strings.quickEntry.split}
          </Text>
          <ChipGroup
            accessibilityLabel={strings.quickEntry.split}
            options={splitOptions}
            value={split}
            onChange={setSplit}
          />
          {shares && split !== 'personal' ? (
            <Surface tone="raised" padding="sm">
              <Stack direction="row" justify="space-between">
                <Text>{`${strings.detail.yourShare} ${formatCurrency(shares.payer.cents)}`}</Text>
                <Text variant="bodyStrong">{`${strings.detail.partnerShare} ${formatCurrency(shares.partner.cents)}`}</Text>
              </Stack>
            </Surface>
          ) : null}
        </Stack>
      ) : null}
      <Stack gap="xs">
        <Text variant="label" tone="textSecondary">
          {strings.quickEntry.visibility}
        </Text>
        <ChipGroup
          accessibilityLabel={strings.quickEntry.visibility}
          options={visibilityOptions}
          value={visibility}
          onChange={setVisibility}
        />
        <Text variant="label" tone="textSecondary">
          {strings.detail.deductible}
        </Text>
        <ChipGroup
          accessibilityLabel={strings.detail.deductible}
          options={deductibleOptions}
          value={deductible}
          onChange={setDeductible}
        />
        {visibility === 'private' ? (
          <Text variant="caption" tone="textSecondary">
            {strings.detail.privateHint}
          </Text>
        ) : null}
      </Stack>
      <TextField
        label={strings.detail.note}
        placeholder={strings.detail.notePlaceholder}
        value={note}
        onChangeText={setNote}
      />

      {mutation.error ? (
        <Text tone="danger" accessibilityRole="alert">
          {errorMessage(mutation.error)}
        </Text>
      ) : null}
      <Button
        label={isPending ? strings.detail.confirm : strings.detail.save}
        onPress={submit}
        loading={mutation.isPending}
        fullWidth
      />
    </Stack>
  );
}

export function TransactionDetailScreen({
  id,
  onDone,
}: {
  readonly id: string;
  readonly onDone: () => void;
}) {
  const transaction = useTransaction(id);
  return (
    <Screen>
      <ScreenHeader title={strings.detail.title} onBack={onDone} />
      <QueryState query={transaction}>
        {transaction.data ? (
          <TransactionEditor transaction={transaction.data} onDone={onDone} />
        ) : null}
      </QueryState>
    </Screen>
  );
}
