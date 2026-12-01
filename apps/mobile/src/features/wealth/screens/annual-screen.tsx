import {
  Button,
  ChipGroup,
  EmptyState,
  formatCurrency,
  ListRow,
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
import { formatIsoDate } from '@/shared/format/dates';
import { moneyFromInput } from '@/shared/format/money-input';
import { useAnnualActions, useAnnualPlan } from '../hooks/use-wealth';
import { MONTHS, strings } from '../strings';

const monthOptions = MONTHS.map((label, index) => ({
  value: String(index + 1),
  label: label.slice(0, 3),
}));

function AddAnnualExpense() {
  const { save } = useAnnualActions();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [month, setMonth] = useState('1');
  const [day, setDay] = useState('1');
  const money = moneyFromInput(amount);
  return (
    <Section title={strings.annual.addTitle}>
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
          <ChipGroup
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
            label={strings.annual.save}
            disabled={!money || !name.trim()}
            loading={save.isPending}
            onPress={() =>
              money &&
              save.mutate(
                { name, amount: money, month: Number(month), day: Number(day) || 1 },
                {
                  onSuccess: () => {
                    setName('');
                    setAmount('');
                  },
                },
              )
            }
            fullWidth
          />
        </Stack>
      </Surface>
    </Section>
  );
}

/** Gastos anuales «sin sustos»: cuánto apartar en cada día de pago. */
export function AnnualScreen({ onBack }: { readonly onBack: () => void }) {
  const plan = useAnnualPlan();
  const { remove } = useAnnualActions();
  const plans = plan.data?.plans ?? [];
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
                <ListRow
                  key={item.expense.id}
                  title={`${item.expense.name} · ${formatCurrency(item.expense.amount.cents)}`}
                  subtitle={`${strings.annual.due(formatIsoDate(item.nextDue.toISO()), item.paydaysLeft)} · ${strings.annual.each(formatCurrency(item.perPayday.cents))}`}
                  trailing={
                    <Button
                      label={strings.annual.remove}
                      variant="ghost"
                      onPress={() => remove.mutate(item.expense.id)}
                    />
                  }
                />
              ))}
            </Section>
          </>
        )}
      </QueryState>
      <AddAnnualExpense />
    </Screen>
  );
}
