import type { TransactionKind } from '@nido/application';
import type { CategoryId, SplitMode } from '@nido/domain';
import {
  applyKeypadKey,
  Button,
  ChipGroup,
  formatCurrency,
  IconButton,
  NumericKeypad,
  Screen,
  SegmentedControl,
  Stack,
  Text,
  TextField,
} from '@nido/ui';
import { useMemo, useState } from 'react';
import { useAccountsOverview } from '@/features/accounts/hooks/use-accounts';
import { errorMessage } from '@/shared/data/result-query';
import { useCategories, useQuickEntry } from '../hooks/use-transactions';
import { splitOptions, strings, visibilityOptions } from '../strings';

const NO_ACCOUNT = 'none';
const CENTS_PER_PESO = 100;

/** Registro rápido: teclado grande, chips y un botón. Sin formularios largos. */
export function QuickEntryScreen({ onDone }: { readonly onDone: () => void }) {
  const save = useQuickEntry();
  const categories = useCategories();
  const accounts = useAccountsOverview();
  const [kind, setKind] = useState<TransactionKind>('expense');
  const [amountText, setAmountText] = useState('');
  const [merchant, setMerchant] = useState('');
  const [categoryId, setCategoryId] = useState<CategoryId | null>(null);
  const [accountId, setAccountId] = useState<string>(NO_ACCOUNT);
  const [split, setSplit] = useState<SplitMode>('personal');
  const [visibility, setVisibility] = useState<'shared' | 'private'>('shared');

  const categoryOptions = useMemo(
    () =>
      (categories.data ?? [])
        .filter((category) =>
          kind === 'income' ? category.id === 'income' : category.id !== 'income',
        )
        .map((category) => ({ value: category.id, label: category.name })),
    [categories.data, kind],
  );
  const accountOptions = [
    { value: NO_ACCOUNT, label: strings.quickEntry.noAccount },
    ...(accounts.data ?? []).map(({ account }) => ({ value: account.id, label: account.name })),
  ];
  const amountCents = Math.round(Number.parseFloat(amountText || '0') * CENTS_PER_PESO);
  const displayAmount = formatCurrency(amountCents);

  const submit = () =>
    save.mutate(
      {
        amountText,
        kind,
        merchant,
        split,
        visibility,
        ...(categoryId ? { categoryId } : {}),
        ...(accountId !== NO_ACCOUNT ? { accountId } : {}),
      },
      { onSuccess: onDone },
    );

  return (
    <Screen>
      <Stack direction="row" align="center" justify="space-between">
        <IconButton icon="close" accessibilityLabel={strings.quickEntry.close} onPress={onDone} />
        <SegmentedControl
          accessibilityLabel={strings.quickEntry.kindLabel}
          value={kind}
          onChange={setKind}
          options={[
            { value: 'expense', label: strings.quickEntry.expense },
            { value: 'income', label: strings.quickEntry.income },
          ]}
        />
      </Stack>

      <Text
        variant="hero"
        align="center"
        accessibilityLabel={strings.quickEntry.amountLabel(displayAmount)}
      >
        {displayAmount}
      </Text>

      <TextField
        label={strings.quickEntry.merchantLabel}
        placeholder={strings.quickEntry.merchantPlaceholder}
        value={merchant}
        onChangeText={setMerchant}
      />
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
      <Stack gap="xs">
        <Text variant="label" tone="textSecondary">
          {strings.quickEntry.account}
        </Text>
        <ChipGroup
          accessibilityLabel={strings.quickEntry.account}
          options={accountOptions}
          value={accountId}
          onChange={setAccountId}
        />
      </Stack>
      {kind === 'expense' ? (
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
      </Stack>

      <NumericKeypad onKey={(key) => setAmountText((current) => applyKeypadKey(current, key))} />
      {save.error ? (
        <Text tone="danger" accessibilityRole="alert">
          {errorMessage(save.error)}
        </Text>
      ) : null}
      <Button
        label={strings.quickEntry.save}
        onPress={submit}
        loading={save.isPending}
        disabled={amountCents <= 0}
        fullWidth
      />
    </Screen>
  );
}
