import { isBirthdayGift } from '@nido/application';
import type { AnnualExpense, AnnualExpensePlan } from '@nido/domain';
import {
  Button,
  ConfirmButton,
  EmptyState,
  formatCurrency,
  ListRow,
  MoneyText,
  OptionPicker,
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
import { formatIsoDate } from '@/shared/format/dates';
import { moneyFromInput } from '@/shared/format/money-input';
import { useAnnualActions, useAnnualPlan } from '../hooks/use-wealth';
import { MONTHS, strings } from '../strings';

const monthOptions = MONTHS.map((label, index) => ({
  value: String(index + 1),
  label: label.slice(0, 3),
}));

/** Alta de un gasto anual, o corrección de uno existente si recibe `expense`. */
function AnnualExpenseForm({
  expense,
  onDone,
}: {
  readonly expense?: AnnualExpense;
  readonly onDone?: () => void;
}) {
  const { save } = useAnnualActions();
  const [name, setName] = useState(expense?.name ?? '');
  const [amount, setAmount] = useState(expense ? String(expense.amount.toPesos()) : '');
  const [month, setMonth] = useState(String(expense?.month ?? 1));
  const [day, setDay] = useState(String(expense?.day ?? 1));
  const money = moneyFromInput(amount);
  return (
    <Section title={expense ? strings.annual.editTitle(expense.name) : strings.annual.addTitle}>
      <Surface padding="md">
        <Stack gap="sm">
          <TextField
            label={strings.annual.name}
            placeholder={strings.annual.namePlaceholder}
            value={name}
            onChangeText={setName}
          />
          <TextField
            label={strings.annual.amount}
            value={amount}
            onChangeText={setAmount}
            inputMode="decimal"
          />
          <OptionPicker
            accessibilityLabel={strings.annual.month}
            options={monthOptions}
            value={month}
            onChange={setMonth}
          />
          <TextField
            label={strings.annual.day}
            value={day}
            onChangeText={setDay}
            inputMode="numeric"
            maxLength={2}
          />
          {save.error ? (
            <Text tone="danger" accessibilityRole="alert">
              {errorMessage(save.error)}
            </Text>
          ) : null}
          <Button
            label={expense ? strings.annual.saveChanges : strings.annual.save}
            disabled={!money || !name.trim()}
            loading={save.isPending}
            onPress={() =>
              money &&
              save.mutate(
                {
                  input: { name, amount: money, month: Number(month), day: Number(day) || 1 },
                  ...(expense ? { id: expense.id } : {}),
                },
                {
                  onSuccess: () => {
                    if (onDone) return onDone();
                    setName('');
                    setAmount('');
                  },
                },
              )
            }
            fullWidth
          />
          {onDone ? (
            <Button label={strings.annual.cancel} variant="ghost" onPress={onDone} />
          ) : null}
        </Stack>
      </Surface>
    </Section>
  );
}

function AnnualRow({
  item,
  onEdit,
}: {
  readonly item: AnnualExpensePlan;
  readonly onEdit: () => void;
}) {
  const { remove } = useAnnualActions();
  const isGift = isBirthdayGift(item.expense);
  return (
    <ListRow
      title={`${item.expense.name} · ${formatCurrency(item.expense.amount.cents)}`}
      subtitle={[
        strings.annual.due(formatIsoDate(item.nextDue.toISO()), item.paydaysLeft),
        strings.annual.each(formatCurrency(item.perPayday.cents)),
        ...(isGift ? [strings.annual.giftHint] : []),
      ].join(' · ')}
      {...(isGift
        ? {}
        : {
            trailing: (
              <Stack gap="xxs" align="flex-end">
                <Button label={strings.annual.edit} variant="ghost" onPress={onEdit} />
                <ConfirmButton
                  label={strings.annual.remove}
                  question={strings.annual.removeQuestion}
                  confirmLabel={strings.annual.removeConfirm}
                  onConfirm={() => remove.mutate(item.expense.id)}
                  loading={remove.isPending}
                />
              </Stack>
            ),
          })}
    />
  );
}

/** Gastos anuales «sin sustos»: cuánto apartar en cada día de pago. */
export function AnnualScreen({ onBack }: { readonly onBack: () => void }) {
  const plan = useAnnualPlan();
  const plans = plan.data?.plans ?? [];
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = plans.find((item) => item.expense.id === editingId)?.expense;
  return (
    <Screen>
      <ScreenHeader title={strings.annual.title} onBack={onBack} />
      <Text tone="textSecondary">{strings.annual.intro}</Text>
      <QueryState query={plan}>
        {plans.length === 0 ? (
          <EmptyState
            icon="calendar"
            title={strings.annual.emptyTitle}
            body={strings.annual.emptyBody}
          />
        ) : (
          <>
            <Surface
              tone="emphasis"
              radius="xxl"
              padding="lg"
              accessibilityLabel={strings.annual.perPayday}
            >
              <Stack gap="xs">
                <Text tone="onEmphasis">{strings.annual.perPayday}</Text>
                <MoneyText
                  cents={plan.data?.perPaydayTotal.cents ?? 0}
                  variant="hero"
                  tone="onEmphasis"
                />
              </Stack>
            </Surface>
            <Section title={strings.annual.title} card>
              {plans.map((item) => (
                <AnnualRow
                  key={item.expense.id}
                  item={item}
                  onEdit={() => setEditingId(item.expense.id)}
                />
              ))}
            </Section>
          </>
        )}
      </QueryState>
      {editing ? (
        <AnnualExpenseForm key={editing.id} expense={editing} onDone={() => setEditingId(null)} />
      ) : (
        <AnnualExpenseForm />
      )}
    </Screen>
  );
}
