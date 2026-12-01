import type { TransactionKind } from '@nido/application';
import type { CategoryId, SplitMode } from '@nido/domain';
import {
  AmountDisplay,
  applyKeypadKey,
  Button,
  EntryHeader,
  FormGroup,
  formatCurrency,
  NumericKeypad,
  Screen,
  SegmentedControl,
  SegmentRow,
  SelectRow,
  SwitchRow,
  Text,
  TextRow,
} from '@nido/ui';
import { useMemo, useState } from 'react';
import { useAccountsOverview } from '@/features/accounts/hooks/use-accounts';
import { useProjects } from '@/features/projects/hooks/use-projects';
import { errorMessage } from '@/shared/data/result-query';
import { formatDayLabel, formatTime } from '@/shared/format/dates';
import { categoryOptions } from '../category-appearance';
import { useCategories, useQuickEntry } from '../hooks/use-transactions';
import { splitOptions, strings } from '../strings';

const NO_ACCOUNT = 'none';
const NO_PROJECT = 'none';
const CENTS_PER_PESO = 100;

/**
 * Registro rápido: monto, una tarjeta agrupada de filas, teclado y un botón.
 * La distribución la ponen los patrones según el estilo visual; la pantalla solo compone.
 */
export function QuickEntryScreen({ onDone }: { readonly onDone: () => void }) {
  const save = useQuickEntry();
  const categories = useCategories();
  const accounts = useAccountsOverview();
  const projects = useProjects();
  const [projectId, setProjectId] = useState<string>(NO_PROJECT);
  const [destinationId, setDestinationId] = useState<string>(NO_ACCOUNT);
  const [queued, setQueued] = useState(false);
  const [openedAt] = useState(() => new Date());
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
      <EntryHeader
        title={strings.quickEntry.title}
        onClose={onDone}
        closeLabel={strings.quickEntry.close}
      >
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
      </EntryHeader>

      <AmountDisplay
        cents={amountCents}
        caption={strings.quickEntry.when(formatDayLabel(openedAt), formatTime(openedAt))}
        accessibilityLabel={strings.quickEntry.amountLabel(displayAmount)}
      />

      <FormGroup>
        <TextRow
          label={strings.quickEntry.merchantLabel}
          placeholder={strings.quickEntry.merchantPlaceholder}
          value={merchant}
          onChangeText={setMerchant}
        />
        {isTransfer ? null : (
          <SelectRow
            label={strings.quickEntry.category}
            options={categoryChoices}
            value={categoryId}
            onChange={setCategoryId}
            icon="tag"
          />
        )}
        <SelectRow
          label={isTransfer ? strings.quickEntry.from : strings.quickEntry.account}
          options={accountOptions}
          value={accountId}
          onChange={setAccountId}
          icon="card"
        />
        {isTransfer ? (
          <SelectRow
            label={strings.quickEntry.to}
            options={destinationOptions}
            value={destinationId}
            onChange={setDestinationId}
            icon="card"
          />
        ) : null}
        {!isTransfer && (projects.data ?? []).length > 0 ? (
          <SelectRow
            label={strings.quickEntry.project}
            options={projectOptions}
            value={projectId}
            onChange={setProjectId}
            icon="goal"
          />
        ) : null}
        {kind === 'expense' ? (
          <SegmentRow
            label={strings.quickEntry.split}
            options={splitOptions}
            value={split}
            onChange={setSplit}
            icon="couple"
          />
        ) : null}
        <SwitchRow
          label={strings.quickEntry.privateLabel}
          hint={strings.quickEntry.privateHint}
          value={visibility === 'private'}
          onChange={(isPrivate) => setVisibility(isPrivate ? 'private' : 'shared')}
          icon="lock"
        />
      </FormGroup>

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
