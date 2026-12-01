import type { TransactionKind } from '@nido/application';
import type { CategoryId, SplitMode } from '@nido/domain';
import {
  applyKeypadKey,
  Button,
  formatCurrency,
  IconButton,
  NumericKeypad,
  OptionPicker,
  Screen,
  SegmentedControl,
  Stack,
  Text,
  TextField,
} from '@nido/ui';
import { useMemo, useState } from 'react';
import { useAccountsOverview } from '@/features/accounts/hooks/use-accounts';
import { useProjects } from '@/features/projects/hooks/use-projects';
import { errorMessage } from '@/shared/data/result-query';
import { categoryOptions } from '../category-appearance';
import { useCategories, useQuickEntry } from '../hooks/use-transactions';
import { splitOptions, strings, visibilityOptions } from '../strings';

const NO_ACCOUNT = 'none';
const NO_PROJECT = 'none';
const CENTS_PER_PESO = 100;

/** Registro rápido: teclado grande, chips y un botón. Sin formularios largos. */
export function QuickEntryScreen({ onDone }: { readonly onDone: () => void }) {
  const save = useQuickEntry();
  const categories = useCategories();
  const accounts = useAccountsOverview();
  const projects = useProjects();
  const [projectId, setProjectId] = useState<string>(NO_PROJECT);
  const [destinationId, setDestinationId] = useState<string>(NO_ACCOUNT);
  const [queued, setQueued] = useState(false);
  const [kind, setKind] = useState<TransactionKind>('expense');
  const [amountText, setAmountText] = useState('');
  const [merchant, setMerchant] = useState('');
  const [categoryId, setCategoryId] = useState<CategoryId | null>(null);
  const [accountId, setAccountId] = useState<string>(NO_ACCOUNT);
  const [split, setSplit] = useState<SplitMode>('personal');
  const [visibility, setVisibility] = useState<'shared' | 'private'>('shared');

  const categoryChoices = useMemo(
    () =>
      categoryOptions(
        (categories.data ?? []).filter((category) =>
          kind === 'income' ? category.id === 'income' : category.id !== 'income',
        ),
      ),
    [categories.data, kind],
  );
  const accountOptions = [
    { value: NO_ACCOUNT, label: strings.quickEntry.noAccount },
    ...(accounts.data ?? []).map(({ account }) => ({ value: account.id, label: account.name })),
  ];
  const isTransfer = kind === 'transfer';
  const destinationOptions = (accounts.data ?? [])
    .filter(({ account }) => account.id !== accountId)
    .map(({ account }) => ({ value: account.id, label: account.name }));
  const projectOptions = [
    { value: NO_PROJECT, label: strings.quickEntry.noProject },
    ...(projects.data ?? []).map(({ project }) => ({
      value: project.id,
      label: project.emoji ? `${project.emoji} ${project.name}` : project.name,
    })),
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
        ...(categoryId && !isTransfer ? { categoryId } : {}),
        ...(accountId !== NO_ACCOUNT ? { accountId } : {}),
        ...(isTransfer && destinationId !== NO_ACCOUNT ? { transferAccountId: destinationId } : {}),
        ...(projectId !== NO_PROJECT && !isTransfer ? { projectId } : {}),
      },
      {
        onSuccess: (outcome) => {
          if (outcome.status === 'queued') setQueued(true);
          else onDone();
        },
      },
    );

  if (queued) {
    return (
      <Screen>
        <Text variant="heading">{strings.quickEntry.queuedTitle}</Text>
        <Text tone="textSecondary">{strings.quickEntry.queuedBody}</Text>
        <Button label={strings.quickEntry.done} onPress={onDone} fullWidth />
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack direction="row" align="center" gap="sm">
        <IconButton icon="close" accessibilityLabel={strings.quickEntry.close} onPress={onDone} />
        <Stack fill>
          <SegmentedControl
            accessibilityLabel={strings.quickEntry.kindLabel}
            value={kind}
            onChange={setKind}
            options={[
              { value: 'expense', label: strings.quickEntry.expense },
              { value: 'income', label: strings.quickEntry.income },
              { value: 'transfer', label: strings.quickEntry.transfer },
            ]}
          />
        </Stack>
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
      {isTransfer ? null : (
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
      )}
      <Stack gap="xs">
        <Text variant="label" tone="textSecondary">
          {isTransfer ? strings.quickEntry.from : strings.quickEntry.account}
        </Text>
        <OptionPicker
          accessibilityLabel={isTransfer ? strings.quickEntry.from : strings.quickEntry.account}
          options={accountOptions}
          value={accountId}
          onChange={setAccountId}
        />
      </Stack>
      {isTransfer ? (
        <Stack gap="xs">
          <Text variant="label" tone="textSecondary">
            {strings.quickEntry.to}
          </Text>
          <OptionPicker
            accessibilityLabel={strings.quickEntry.to}
            options={destinationOptions}
            value={destinationId}
            onChange={setDestinationId}
          />
        </Stack>
      ) : null}
      {!isTransfer && (projects.data ?? []).length > 0 ? (
        <Stack gap="xs">
          <Text variant="label" tone="textSecondary">
            {strings.quickEntry.project}
          </Text>
          <OptionPicker
            accessibilityLabel={strings.quickEntry.project}
            options={projectOptions}
            value={projectId}
            onChange={setProjectId}
          />
        </Stack>
      ) : null}
      {kind === 'expense' ? (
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
        disabled={amountCents <= 0 || (isTransfer && destinationId === NO_ACCOUNT)}
        fullWidth
      />
    </Screen>
  );
}
