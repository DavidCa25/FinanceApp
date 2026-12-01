import type { InstallmentRecord } from '@nido/application';
import { CalendarDate, Money, simulateInstallment } from '@nido/domain';
import {
  Button,
  ConfirmButton,
  DateField,
  EmptyState,
  formatCurrency,
  ListRow,
  MoneyText,
  OptionPicker,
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

type MonthOption = string;
const toMonthOption = (value: string) => ({ value, label: `${value} MSI` });
const monthOptions = INSTALLMENT_MONTH_OPTIONS.map(toMonthOption);
const DEFAULT_MONTHS: MonthOption = '12';

/** Las opciones comunes, más los meses de una compra detectada que no estén en la lista (ej. 15). */
const monthOptionsFor = (months?: number) =>
  months === undefined || monthOptions.some((option) => option.value === String(months))
    ? monthOptions
    : [...monthOptions, toMonthOption(String(months))];

const pesos = (text: string): Money | null => {
  const money = Money.fromPesos(Number(text.replace(/,/g, '')));
  return money.ok && money.value.cents > 0 ? money.value : null;
};

/** Alta de una compra a MSI, o corrección de una existente si recibe `record`. */
function InstallmentForm({
  today,
  record,
  onDone,
}: {
  readonly today: CalendarDate;
  readonly record?: InstallmentRecord;
  readonly onDone?: () => void;
}) {
  const { save } = useInstallmentActions();
  const [description, setDescription] = useState(record?.description ?? '');
  const [total, setTotal] = useState(record ? String(record.total.toPesos()) : '');
  const [months, setMonths] = useState<MonthOption>(
    record ? String(record.months) : DEFAULT_MONTHS,
  );
  const [firstPayment, setFirstPayment] = useState(record?.firstPayment.toISO() ?? today.toISO());
  const amount = pesos(total);

  const submit = () => {
    if (!amount) return;
    save.mutate(
      {
        input: {
          description,
          total: amount,
          months: Number(months),
          firstPayment: CalendarDate.parse(firstPayment),
          accountId: record?.accountId ?? null,
          visibility: record?.visibility ?? 'shared',
        },
        ...(record ? { id: record.id } : {}),
      },
      {
        onSuccess: () => {
          if (onDone) return onDone();
          setDescription('');
          setTotal('');
        },
      },
    );
  };

  return (
    <Section
      title={
        record ? strings.installments.editTitle(record.description) : strings.installments.addTitle
      }
    >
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
          <OptionPicker
            accessibilityLabel={strings.installments.months}
            options={monthOptionsFor(record?.months)}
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
            label={record ? strings.installments.saveChanges : strings.installments.save}
            onPress={submit}
            disabled={!amount || !description.trim()}
            loading={save.isPending}
            fullWidth
          />
          {onDone ? (
            <Button label={strings.installments.cancel} variant="ghost" onPress={onDone} />
          ) : null}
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
          <OptionPicker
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
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = plans.find((plan) => plan.record.id === editingId)?.record;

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
                    <Stack gap="xxs" align="flex-end">
                      <Button
                        label={strings.installments.edit}
                        variant="ghost"
                        onPress={() => setEditingId(plan.record.id)}
                      />
                      <ConfirmButton
                        label={strings.installments.remove}
                        question={strings.installments.removeQuestion}
                        confirmLabel={strings.installments.removeConfirm}
                        onConfirm={() => remove.mutate(plan.record.id)}
                        loading={remove.isPending}
                      />
                    </Stack>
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
      {editing ? (
        <InstallmentForm
          key={editing.id}
          today={today}
          record={editing}
          onDone={() => setEditingId(null)}
        />
      ) : (
        <InstallmentForm today={today} />
      )}
    </Screen>
  );
}
