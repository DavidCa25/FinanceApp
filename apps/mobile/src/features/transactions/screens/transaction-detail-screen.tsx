import type { DeductibleKind, Transaction, TransactionChanges } from '@nido/application';
import type { CategoryId, SplitMode } from '@nido/domain';
import {
  Button,
  ConfirmButton,
  DateField,
  formatCurrency,
  MoneyText,
  OptionPicker,
  Screen,
  ScreenHeader,
  Stack,
  Surface,
  Text,
  TextField,
} from '@nido/ui';
import { useState } from 'react';
import { Linking } from 'react-native';
import { useAccountsOverview } from '@/features/accounts/hooks/use-accounts';
import { useProjects } from '@/features/projects/hooks/use-projects';
import { QueryState } from '@/shared/components/query-state';
import { errorMessage } from '@/shared/data/result-query';
import { formatDayLabel, formatTime, toIsoDateInput, withIsoDate } from '@/shared/format/dates';
import { mapsUrl } from '@/shared/format/maps-url';
import { moneyFromInput } from '@/shared/format/money-input';
import { categoryOptions } from '../category-appearance';
import { ReceiptPhoto } from '../components/receipt-photo';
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

const NO_PROJECT = 'none';
const NO_ACCOUNT = 'none';

function TransactionEditor({
  transaction,
  onDone,
}: {
  readonly transaction: Transaction;
  readonly onDone: () => void;
}) {
  const categories = useCategories();
  const update = useUpdateTransaction();
  const { confirm, discard } = useInboxActions();
  const accounts = useAccountsOverview();
  const [merchant, setMerchant] = useState(transaction.merchant);
  const [amountText, setAmountText] = useState(String(transaction.amount.toPesos()));
  const [dateText, setDateText] = useState(toIsoDateInput(transaction.occurredAt));
  const [accountId, setAccountId] = useState<string>(transaction.accountId ?? NO_ACCOUNT);
  const amount = moneyFromInput(amountText);
  const occurredAt = withIsoDate(transaction.occurredAt, dateText);
  const [categoryId, setCategoryId] = useState<CategoryId | null>(transaction.categoryId);
  const [split, setSplit] = useState<SplitMode>(transaction.split);
  const [visibility, setVisibility] = useState(transaction.visibility);
  const [note, setNote] = useState(transaction.note ?? '');
  const shares = useSplitPreview(transaction, split);

  const [deductible, setDeductible] = useState<DeductibleKind | 'none'>(
    transaction.deductibleKind ?? 'none',
  );
  const projects = useProjects();
  const [projectId, setProjectId] = useState<string>(transaction.projectId ?? NO_PROJECT);
  const changes: TransactionChanges = {
    ...(amount ? { amount } : {}),
    ...(merchant.trim() ? { merchant: merchant.trim() } : {}),
    ...(occurredAt ? { occurredAt } : {}),
    accountId: accountId === NO_ACCOUNT ? null : accountId,
    categoryId,
    split,
    visibility,
    note: note.trim() || null,
    deductibleKind: deductible === 'none' ? null : deductible,
    projectId: projectId === NO_PROJECT ? null : projectId,
  };
  const projectOptions = [
    { value: NO_PROJECT, label: strings.quickEntry.noProject },
    ...(projects.data ?? []).map(({ project }) => ({ value: project.id, label: project.name })),
  ];
  const accountOptions = [
    { value: NO_ACCOUNT, label: strings.detail.noAccount },
    ...(accounts.data ?? []).map(({ account }) => ({ value: account.id, label: account.name })),
  ];
  const isValid = amount !== null && occurredAt !== null && merchant.trim().length > 0;
  const isPending = transaction.status === 'pending';
  const location = transaction.location;
  const mutation = isPending ? confirm : update;
  const submit = () =>
    !isValid
      ? undefined
      : isPending
        ? confirm.mutate({ id: transaction.id, changes }, { onSuccess: onDone })
        : update.mutate({ id: transaction.id, changes }, { onSuccess: onDone });

  const categoryChoices = categoryOptions(categories.data ?? []);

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
        {location ? (
          <Button
            label={strings.detail.openMap}
            icon="share"
            variant="ghost"
            onPress={() =>
              void Linking.openURL(
                mapsUrl(
                  location.latitude,
                  location.longitude,
                  location.label ?? transaction.merchant,
                ),
              )
            }
          />
        ) : null}
      </Stack>

      <TextField label={strings.detail.merchant} value={merchant} onChangeText={setMerchant} />
      <Stack direction="row" gap="sm">
        <Stack fill>
          <TextField
            label={strings.detail.amount}
            value={amountText}
            onChangeText={setAmountText}
            inputMode="decimal"
            {...(amount ? {} : { error: strings.detail.invalidAmount })}
          />
        </Stack>
        <Stack fill>
          <DateField
            label={strings.detail.date}
            value={dateText}
            onChange={setDateText}
            {...(occurredAt ? {} : { error: strings.detail.invalidDate })}
          />
        </Stack>
      </Stack>
      {accountOptions.length > 1 ? (
        <Stack gap="xs">
          <Text variant="label" tone="textSecondary">
            {strings.detail.account}
          </Text>
          <OptionPicker
            accessibilityLabel={strings.detail.account}
            options={accountOptions}
            value={accountId}
            onChange={setAccountId}
          />
        </Stack>
      ) : null}
      <Stack gap="xs">
        <Text variant="label" tone="textSecondary">
          {strings.quickEntry.category}
        </Text>
        <OptionPicker
          accessibilityLabel={strings.quickEntry.category}
          options={categoryChoices}
          value={categoryId}
          onChange={setCategoryId}
        />
      </Stack>
      {transaction.kind === 'expense' ? (
        <Stack gap="xs">
          <Text variant="label" tone="textSecondary">
            {strings.quickEntry.split}
          </Text>
          <OptionPicker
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
        <OptionPicker
          accessibilityLabel={strings.quickEntry.visibility}
          options={visibilityOptions}
          value={visibility}
          onChange={setVisibility}
        />
        <Text variant="label" tone="textSecondary">
          {strings.detail.deductible}
        </Text>
        <OptionPicker
          accessibilityLabel={strings.detail.deductible}
          options={deductibleOptions}
          value={deductible}
          onChange={setDeductible}
        />
        {(projects.data ?? []).length > 0 ? (
          <>
            <Text variant="label" tone="textSecondary">
              {strings.quickEntry.project}
            </Text>
            <OptionPicker
              accessibilityLabel={strings.quickEntry.project}
              options={projectOptions}
              value={projectId}
              onChange={setProjectId}
            />
          </>
        ) : null}
        <ReceiptPhoto transaction={transaction} />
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
        disabled={!isValid}
        fullWidth
      />
      <ConfirmButton
        label={strings.detail.remove}
        question={strings.detail.removeQuestion}
        confirmLabel={strings.detail.removeConfirm}
        onConfirm={() => discard.mutate(transaction.id, { onSuccess: onDone })}
        loading={discard.isPending}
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
