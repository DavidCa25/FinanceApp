import { CalendarDate, Money, simulateInstallment } from '@nido/domain';
import {
  Button,
  ChipGroup,
  DateField,
  EmptyState,
  formatCurrency,
  ListRow,
  MoneyText,
  ProgressBar,
  Screen,
  ScreenHeader,
  Section,
  Stack,
  Surface,
  Text,
  TextField,
} from '@nido/ui';
import { useState } from 'react';
import { useContainer } from '@/composition/container-context';
import { QueryState } from '@/shared/components/query-state';
import { errorMessage } from '@/shared/data/result-query';
import { useInstallmentActions, useInstallments } from '../hooks/use-control';
import { INSTALLMENT_MONTH_OPTIONS, strings } from '../strings';

type MonthOption = (typeof INSTALLMENT_MONTH_OPTIONS)[number];
const monthOptions = INSTALLMENT_MONTH_OPTIONS.map((value) => ({ value, label: `${value} MSI` }));
const DEFAULT_MONTHS: MonthOption = '12';

const pesos = (text: string): Money | null => {
  const money = Money.fromPesos(Number(text.replace(/,/g, '')));
  return money.ok && money.value.cents > 0 ? money.value : null;
};

function AddInstallment({ today }: { readonly today: CalendarDate }) {
  const { save } = useInstallmentActions();
  const [description, setDescription] = useState('');
  const [total, setTotal] = useState('');
  const [months, setMonths] = useState<MonthOption>(DEFAULT_MONTHS);
  const [firstPayment, setFirstPayment] = useState(today.toISO());
  const amount = pesos(total);

  const submit = () => {
    if (!amount) return;
    save.mutate(
      {
        description,
        total: amount,
        months: Number(months),
        firstPayment: CalendarDate.parse(firstPayment),
        accountId: null,
        visibility: 'shared',
      },
      {
        onSuccess: () => {
          setDescription('');
          setTotal('');
        },
      },
    );
  };

  return (
    <Section title={strings.installments.addTitle}>
      <Surface padding="md">
        <Stack gap="sm">
          <TextField
            label={strings.installments.description}
            placeholder={strings.installments.descriptionPlaceholder}
            value={description}
            onChangeText={setDescription}
          />
          <TextField
            label={strings.installments.total}
            value={total}
            onChangeText={setTotal}
            inputMode="decimal"
          />
          <ChipGroup
            accessibilityLabel={strings.installments.months}
            options={monthOptions}
            value={months}
            onChange={setMonths}
          />
          <DateField
            label={strings.installments.firstPayment}
            value={firstPayment}
            onChange={setFirstPayment}
          />
          {save.error ? (
            <Text tone="danger" accessibilityRole="alert">
              {errorMessage(save.error)}
            </Text>
          ) : null}
          <Button
            label={strings.installments.save}
            onPress={submit}
            disabled={!amount || !description.trim()}
            loading={save.isPending}
            fullWidth
          />
        </Stack>
      </Surface>
    </Section>
  );
}

function Simulator({ today }: { readonly today: CalendarDate }) {
  const overview = useInstallments();
  const [price, setPrice] = useState('');
  const [months, setMonths] = useState<MonthOption>('6');
  const amount = pesos(price);
  const plans = overview.data?.plans.map((plan) => plan.record) ?? [];
  const result = amount ? simulateInstallment(plans, amount, Number(months), today) : null;
  return (
    <Section title={strings.installments.simulatorTitle}>
      <Surface padding="md">
        <Stack gap="sm">
          <TextField
            label={strings.installments.simulatorAmount}
            value={price}
            onChangeText={setPrice}
            inputMode="decimal"
          />
          <ChipGroup
            accessibilityLabel={strings.installments.months}
            options={monthOptions}
            value={months}
            onChange={setMonths}
          />
          {result ? (
            <Text variant="bodyStrong">
              {strings.installments.simulatorResult(formatCurrency(result.cents))}
            </Text>
          ) : null}
        </Stack>
      </Surface>
    </Section>
  );
}

export function InstallmentsScreen({ onBack }: { readonly onBack: () => void }) {
  const overview = useInstallments();
  const { remove } = useInstallmentActions();
  const today = useContainer().today();
  const plans = overview.data?.plans ?? [];

  return (
    <Screen>
      <ScreenHeader title={strings.installments.title} onBack={onBack} />
      <QueryState query={overview}>
        <Surface
          tone="emphasis"
          radius="xxl"
          padding="lg"
          accessibilityLabel={strings.installments.monthly}
        >
          <Stack gap="xs">
            <Text tone="onEmphasis">{strings.installments.monthly}</Text>
            <MoneyText
              cents={overview.data?.monthlyCommitment.cents ?? 0}
              variant="hero"
              tone="onEmphasis"
            />
          </Stack>
        </Surface>
        {plans.length === 0 ? (
          <EmptyState
            icon="card"
            title={strings.installments.emptyTitle}
            body={strings.installments.emptyBody}
          />
        ) : (
          <Section title={strings.installments.title} card>
            {plans.map((plan) => (
              <Stack key={plan.record.id} gap="xs">
                <ListRow
                  title={plan.record.description}
                  subtitle={
                    plan.isFinished
                      ? strings.installments.finished
                      : `${strings.installments.progress(plan.paidMonths, plan.record.months)} · ${formatCurrency(plan.monthlyPayment.cents)}/mes`
                  }
                  trailing={
                    <Button
                      label={strings.installments.remove}
                      variant="ghost"
                      onPress={() => remove.mutate(plan.record.id)}
                    />
                  }
                />
                <ProgressBar
                  value={plan.paidMonths / plan.record.months}
                  accessibilityLabel={strings.installments.progress(
                    plan.paidMonths,
                    plan.record.months,
                  )}
                />
              </Stack>
            ))}
          </Section>
        )}
      </QueryState>
      <Simulator today={today} />
      <AddInstallment today={today} />
    </Screen>
  );
}
