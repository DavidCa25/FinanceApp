import type { Account, AccountInput, AccountKind, AccountVisibility } from '@nido/application';
import { Money } from '@nido/domain';
import { Button, ChipGroup, Screen, ScreenHeader, Stack, Text, TextField } from '@nido/ui';
import { useState } from 'react';
import { errorMessage } from '@/shared/data/result-query';
import { useAccountsOverview, useArchiveAccount, useSaveAccount } from '../hooks/use-accounts';
import { kindOptions, strings, visibilityOptions } from '../strings';

const optionalText = (value: string): string | undefined => value.trim() || undefined;
const optionalDay = (value: string): number | undefined =>
  value.trim() ? Number(value) : undefined;

const toInput = (form: FormState): AccountInput => {
  const isCredit = form.kind === 'credit';
  const limit =
    isCredit && form.limit.trim() ? Money.fromPesos(Number(form.limit.replace(/,/g, ''))) : null;
  const balance =
    !isCredit && form.balance.trim()
      ? Money.fromPesos(Number(form.balance.replace(/,/g, '')))
      : null;
  const rate = isCredit && form.rate.trim() ? Number(form.rate) : undefined;
  const statementDay = isCredit ? optionalDay(form.statementDay) : undefined;
  const paymentDueDay = isCredit ? optionalDay(form.paymentDueDay) : undefined;
  const institution = optionalText(form.institution);
  const last4 = optionalText(form.last4);
  const walletName = optionalText(form.walletName);
  return {
    kind: form.kind,
    name: form.name,
    visibility: form.visibility,
    ...(institution ? { institution } : {}),
    ...(last4 ? { last4 } : {}),
    ...(walletName ? { walletName } : {}),
    ...(limit?.ok ? { creditLimit: limit.value } : {}),
    ...(statementDay ? { statementDay } : {}),
    ...(paymentDueDay ? { paymentDueDay } : {}),
    ...(balance?.ok ? { currentBalance: balance.value } : {}),
    ...(rate !== undefined && Number.isFinite(rate) ? { annualRatePercent: rate } : {}),
  };
};

interface FormState {
  kind: AccountKind;
  name: string;
  institution: string;
  last4: string;
  walletName: string;
  limit: string;
  statementDay: string;
  paymentDueDay: string;
  balance: string;
  rate: string;
  visibility: AccountVisibility;
}

const formFrom = (account?: Account): FormState => ({
  kind: account?.kind ?? 'credit',
  name: account?.name ?? '',
  institution: account?.institution ?? '',
  last4: account?.last4 ?? '',
  walletName: account?.walletName ?? '',
  limit: account?.creditLimit ? String(account.creditLimit.toPesos()) : '',
  statementDay: account?.statementDay ? String(account.statementDay) : '',
  paymentDueDay: account?.paymentDueDay ? String(account.paymentDueDay) : '',
  balance: account?.currentBalance ? String(account.currentBalance.toPesos()) : '',
  rate: account?.annualRatePercent !== undefined ? String(account.annualRatePercent) : '',
  visibility: account?.visibility ?? 'shared',
});

function AccountForm({
  account,
  onDone,
}: {
  readonly account?: Account;
  readonly onDone: () => void;
}) {
  const save = useSaveAccount();
  const archive = useArchiveAccount();
  const [form, setForm] = useState<FormState>(() => formFrom(account));
  const set =
    <Key extends keyof FormState>(key: Key) =>
    (value: FormState[Key]) =>
      setForm((current) => ({ ...current, [key]: value }));

  return (
    <Stack gap="md">
      <Stack gap="xs">
        <Text variant="label" tone="textSecondary">
          {strings.form.kind}
        </Text>
        <ChipGroup
          accessibilityLabel={strings.form.kind}
          options={kindOptions}
          value={form.kind}
          onChange={set('kind')}
        />
      </Stack>
      <TextField
        label={strings.form.name}
        placeholder={strings.form.namePlaceholder}
        value={form.name}
        onChangeText={set('name')}
      />
      <TextField
        label={strings.form.institution}
        placeholder={strings.form.institutionPlaceholder}
        value={form.institution}
        onChangeText={set('institution')}
      />
      <TextField
        label={strings.form.last4}
        value={form.last4}
        onChangeText={set('last4')}
        inputMode="numeric"
        maxLength={4}
      />
      <TextField
        label={strings.form.walletName}
        hint={strings.form.walletHint}
        value={form.walletName}
        onChangeText={set('walletName')}
      />
      {form.kind === 'credit' ? (
        <>
          <TextField
            label={strings.form.limit}
            value={form.limit}
            onChangeText={set('limit')}
            inputMode="decimal"
          />
          <Stack direction="row" gap="sm">
            <Stack fill>
              <TextField
                label={strings.form.statementDay}
                value={form.statementDay}
                onChangeText={set('statementDay')}
                inputMode="numeric"
                maxLength={2}
              />
            </Stack>
            <Stack fill>
              <TextField
                label={strings.form.paymentDueDay}
                value={form.paymentDueDay}
                onChangeText={set('paymentDueDay')}
                inputMode="numeric"
                maxLength={2}
              />
            </Stack>
          </Stack>
          <TextField
            label={strings.form.rate}
            hint={strings.form.rateHint}
            value={form.rate}
            onChangeText={set('rate')}
            inputMode="decimal"
          />
        </>
      ) : (
        <TextField
          label={strings.form.balance}
          hint={strings.form.balanceHint}
          value={form.balance}
          onChangeText={set('balance')}
          inputMode="decimal"
        />
      )}
      <Stack gap="xs">
        <Text variant="label" tone="textSecondary">
          {strings.form.visibility}
        </Text>
        <ChipGroup
          accessibilityLabel={strings.form.visibility}
          options={visibilityOptions}
          value={form.visibility}
          onChange={set('visibility')}
        />
      </Stack>
      {save.error ? (
        <Text tone="danger" accessibilityRole="alert">
          {errorMessage(save.error)}
        </Text>
      ) : null}
      <Button
        label={strings.form.save}
        onPress={() =>
          save.mutate(
            { input: toInput(form), ...(account ? { id: account.id } : {}) },
            { onSuccess: onDone },
          )
        }
        loading={save.isPending}
        fullWidth
      />
      {account ? (
        <Button
          label={strings.form.archive}
          icon="trash"
          variant="ghost"
          onPress={() => archive.mutate(account.id, { onSuccess: onDone })}
          loading={archive.isPending}
        />
      ) : null}
    </Stack>
  );
}

export function AccountFormScreen({
  id,
  onDone,
}: {
  readonly id?: string;
  readonly onDone: () => void;
}) {
  const accounts = useAccountsOverview();
  const account = id
    ? accounts.data?.find((overview) => overview.account.id === id)?.account
    : undefined;
  const isLoadingExisting = Boolean(id) && !account;
  return (
    <Screen>
      <ScreenHeader title={id ? strings.form.editTitle : strings.form.newTitle} onBack={onDone} />
      {isLoadingExisting ? null : <AccountForm {...(account ? { account } : {})} onDone={onDone} />}
    </Screen>
  );
}
