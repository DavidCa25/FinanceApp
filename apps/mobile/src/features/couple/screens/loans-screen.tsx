import type { LoanStatus } from '@nido/domain';
import { CalendarDate } from '@nido/domain';
import {
  Badge,
  Button,
  Chip,
  ChipGroup,
  DateField,
  EmptyState,
  formatCurrency,
  MoneyText,
  Screen,
  ScreenHeader,
  Section,
  Stack,
  Surface,
  Text,
  TextField,
} from '@nido/ui';
import { useState } from 'react';
import { QueryState } from '@/shared/components/query-state';
import { errorMessage } from '@/shared/data/result-query';
import { moneyFromInput } from '@/shared/format/money-input';
import { useLoanActions, useLoans } from '../hooks/use-couple';
import { strings } from '../strings';

type Direction = 'lent' | 'borrowed';
const directionOptions: ReadonlyArray<{ value: Direction; label: string }> = [
  { value: 'lent', label: strings.loans.lent },
  { value: 'borrowed', label: strings.loans.borrowed },
];

function LoanCard({ status }: { readonly status: LoanStatus }) {
  const { pay, remove } = useLoanActions();
  const [payment, setPayment] = useState('');
  const amount = moneyFromInput(payment);
  const { loan } = status;
  return (
    <Surface padding="md" accessibilityLabel={loan.counterparty}>
      <Stack gap="xs">
        <Stack direction="row" justify="space-between" align="center">
          <Text variant="bodyStrong">{loan.counterparty}</Text>
          <MoneyText cents={loan.principal.cents} />
        </Stack>
        <Stack direction="row" gap="xs" wrap>
          <Badge label={loan.direction === 'lent' ? strings.loans.lent : strings.loans.borrowed} />
          {status.isSettled ? (
            <Badge label={strings.loans.settled} tone="success" />
          ) : (
            <Badge label={strings.loans.outstanding(formatCurrency(status.outstanding.cents))} />
          )}
          {status.isOverdue ? <Badge label={strings.loans.overdue} tone="danger" /> : null}
        </Stack>
        {status.isSettled ? null : (
          <Stack direction="row" gap="xs" align="flex-end">
            <Stack fill>
              <TextField
                label={strings.loans.payment}
                value={payment}
                onChangeText={setPayment}
                inputMode="decimal"
              />
            </Stack>
            <Button
              label={strings.loans.addPayment}
              variant="secondary"
              disabled={!amount}
              onPress={() =>
                amount && pay.mutate({ id: loan.id, amount }, { onSuccess: () => setPayment('') })
              }
            />
          </Stack>
        )}
        <Button
          label={strings.loans.remove}
          variant="ghost"
          onPress={() => remove.mutate(loan.id)}
        />
      </Stack>
    </Surface>
  );
}

function AddLoan() {
  const { save } = useLoanActions();
  const [counterparty, setCounterparty] = useState('');
  const [amount, setAmount] = useState('');
  const [direction, setDirection] = useState<Direction>('lent');
  const [dueDate, setDueDate] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const principal = moneyFromInput(amount);

  const submit = () => {
    if (!principal) return;
    save.mutate(
      {
        counterparty,
        direction,
        principal,
        dueDate: /^\d{4}-\d{2}-\d{2}$/.test(dueDate) ? CalendarDate.parse(dueDate) : null,
        visibility: isPrivate ? 'private' : 'shared',
      },
      {
        onSuccess: () => {
          setCounterparty('');
          setAmount('');
          setDueDate('');
        },
      },
    );
  };

  return (
    <Section title={strings.loans.addTitle}>
      <Surface padding="md">
        <Stack gap="sm">
          <ChipGroup
            accessibilityLabel={strings.loans.direction}
            options={directionOptions}
            value={direction}
            onChange={setDirection}
          />
          <TextField
            label={strings.loans.counterparty}
            placeholder={strings.loans.counterpartyPlaceholder}
            value={counterparty}
            onChangeText={setCounterparty}
          />
          <TextField
            label={strings.loans.amount}
            value={amount}
            onChangeText={setAmount}
            inputMode="decimal"
          />
          <DateField label={strings.loans.dueDate} value={dueDate} onChange={setDueDate} />
          <Chip
            label={strings.loans.private}
            selected={isPrivate}
            onPress={() => setIsPrivate((value) => !value)}
          />
          {save.error ? (
            <Text tone="danger" accessibilityRole="alert">
              {errorMessage(save.error)}
            </Text>
          ) : null}
          <Button
            label={strings.loans.save}
            onPress={submit}
            disabled={!principal || !counterparty.trim()}
            loading={save.isPending}
            fullWidth
          />
        </Stack>
      </Surface>
    </Section>
  );
}

/** Préstamos con terceros: les deben o deben, abonos y vencidos. */
export function LoansScreen({ onBack }: { readonly onBack: () => void }) {
  const loans = useLoans();
  const items = loans.data?.loans ?? [];
  return (
    <Screen>
      <ScreenHeader title={strings.loans.title} onBack={onBack} />
      <Text tone="textSecondary">{strings.loans.intro}</Text>
      <QueryState query={loans}>
        {items.length === 0 ? (
          <EmptyState
            icon="couple"
            title={strings.loans.emptyTitle}
            body={strings.loans.emptyBody}
          />
        ) : (
          <Stack gap="sm">
            <Text variant="bodyStrong">{`${strings.loans.net}: ${formatCurrency(loans.data?.net.cents ?? 0)}`}</Text>
            {items.map((status) => (
              <LoanCard key={status.loan.id} status={status} />
            ))}
          </Stack>
        )}
      </QueryState>
      <AddLoan />
    </Screen>
  );
}
