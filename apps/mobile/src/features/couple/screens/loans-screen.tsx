import type { LoanEntry, LoanRecord } from '@nido/application';
import { CalendarDate } from '@nido/domain';
import {
  Badge,
  Button,
  ConfirmButton,
  DateField,
  EmptyState,
  FormGroup,
  formatCurrency,
  ListRow,
  MoneyText,
  Screen,
  ScreenHeader,
  Section,
  SegmentRow,
  Stack,
  Surface,
  SwitchRow,
  Text,
  TextField,
  TextRow,
} from '@nido/ui';
import { useState } from 'react';
import { QueryState } from '@/shared/components/query-state';
import { errorMessage } from '@/shared/data/result-query';
import { formatIsoDate } from '@/shared/format/dates';
import { moneyFromInput } from '@/shared/format/money-input';
import { useLoanActions, useLoans } from '../hooks/use-couple';
import { strings } from '../strings';

type Direction = 'lent' | 'borrowed';
const directionOptions: ReadonlyArray<{ value: Direction; label: string }> = [
  { value: 'lent', label: strings.loans.lent },
  { value: 'borrowed', label: strings.loans.borrowed },
];

function LoanCard({ status }: { readonly status: LoanEntry }) {
  const { pay, remove, undoPayment } = useLoanActions();
  const [payment, setPayment] = useState('');
  const [editing, setEditing] = useState(false);
  const amount = moneyFromInput(payment);
  const loan = status.record;
  if (editing) return <LoanForm loan={loan} onDone={() => setEditing(false)} />;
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
                hint={strings.loans.paymentHint}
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
        {loan.payments.length > 0 ? (
          <Stack gap="xxs">
            <Text variant="label" tone="textSecondary">
              {strings.loans.payments}
            </Text>
            {loan.payments.map((entry) => (
              <ListRow
                key={entry.id}
                title={strings.loans.paymentRow(formatIsoDate(entry.paidOn.toISO()))}
                trailing={
                  <Stack gap="xxs" align="flex-end">
                    <MoneyText cents={entry.amount.cents} variant="bodyStrong" />
                    <ConfirmButton
                      label={strings.loans.undoPayment}
                      question={strings.loans.undoPaymentQuestion}
                      confirmLabel={strings.loans.undoPaymentConfirm}
                      onConfirm={() => undoPayment.mutate(entry.id)}
                      loading={undoPayment.isPending}
                    />
                  </Stack>
                }
              />
            ))}
          </Stack>
        ) : null}
        <Stack direction="row" gap="xs" wrap>
          <Button label={strings.loans.edit} variant="secondary" onPress={() => setEditing(true)} />
          <ConfirmButton
            label={strings.loans.remove}
            question={strings.loans.removeQuestion}
            confirmLabel={strings.loans.removeConfirm}
            onConfirm={() => remove.mutate(loan.id)}
            loading={remove.isPending}
          />
        </Stack>
      </Stack>
    </Surface>
  );
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Alta de un préstamo, o corrección de uno existente si recibe `loan`. */
function LoanForm({ loan, onDone }: { readonly loan?: LoanRecord; readonly onDone?: () => void }) {
  const { save } = useLoanActions();
  const [counterparty, setCounterparty] = useState(loan?.counterparty ?? '');
  const [amount, setAmount] = useState(loan ? String(loan.principal.toPesos()) : '');
  const [direction, setDirection] = useState<Direction>(loan?.direction ?? 'lent');
  const [dueDate, setDueDate] = useState(loan?.dueDate?.toISO() ?? '');
  const [isPrivate, setIsPrivate] = useState(loan?.visibility === 'private');
  const principal = moneyFromInput(amount);

  const submit = () => {
    if (!principal) return;
    save.mutate(
      {
        input: {
          counterparty,
          direction,
          principal,
          dueDate: ISO_DATE.test(dueDate) ? CalendarDate.parse(dueDate) : null,
          visibility: isPrivate ? 'private' : 'shared',
        },
        ...(loan ? { id: loan.id } : {}),
      },
      {
        onSuccess: () => {
          if (onDone) return onDone();
          setCounterparty('');
          setAmount('');
          setDueDate('');
        },
      },
    );
  };

  return (
    <Section title={loan ? strings.loans.editTitle(loan.counterparty) : strings.loans.addTitle}>
      <Stack gap="sm">
        <FormGroup>
          <SegmentRow
            label={strings.loans.direction}
            options={directionOptions}
            value={direction}
            onChange={setDirection}
            icon="repeat"
          />
          <TextRow
            label={strings.loans.counterparty}
            placeholder={strings.loans.counterpartyPlaceholder}
            value={counterparty}
            onChangeText={setCounterparty}
          />
          <TextRow
            label={strings.loans.amount}
            value={amount}
            onChangeText={setAmount}
            inputMode="decimal"
          />
          <SwitchRow
            label={strings.loans.private}
            value={isPrivate}
            onChange={setIsPrivate}
            icon="lock"
          />
        </FormGroup>
        <DateField label={strings.loans.dueDate} value={dueDate} onChange={setDueDate} />
        {save.error ? (
          <Text tone="danger" accessibilityRole="alert">
            {errorMessage(save.error)}
          </Text>
        ) : null}
        <Button
          label={loan ? strings.loans.saveChanges : strings.loans.save}
          onPress={submit}
          disabled={!principal || !counterparty.trim()}
          loading={save.isPending}
          fullWidth
        />
        {onDone ? <Button label={strings.loans.cancel} variant="ghost" onPress={onDone} /> : null}
      </Stack>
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
              <LoanCard key={status.record.id} status={status} />
            ))}
          </Stack>
        )}
      </QueryState>
      <LoanForm />
    </Screen>
  );
}
