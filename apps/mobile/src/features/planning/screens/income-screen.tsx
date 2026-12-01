import type { Income, IncomeKind } from '@nido/application';
import {
  type IncomeAmountBasis,
  Money,
  monthlyFromPerPayday,
  type PayFrequency,
  type PayScheduleRecord,
  perPaydayAmount,
} from '@nido/domain';
import {
  Button,
  DateField,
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
import { useEffect, useState } from 'react';
import { useCurrentUser } from '@/features/auth';
import { QueryState } from '@/shared/components/query-state';
import { errorMessage } from '@/shared/data/result-query';
import {
  useIncomeActions,
  useIncomes,
  useMyPaySchedule,
  useSavePaySchedule,
} from '../hooks/use-planning';
import { frequencyOptions, strings } from '../strings';

const LAST_DAY = 31;
const usesDaysOfMonth = (frequency: PayFrequency) =>
  frequency === 'semi_monthly' || frequency === 'monthly';

function PayScheduleForm() {
  const current = useMyPaySchedule();
  const save = useSavePaySchedule();
  const [frequency, setFrequency] = useState<PayFrequency>('semi_monthly');
  const [firstDay, setFirstDay] = useState('15');
  const [secondDay, setSecondDay] = useState(String(LAST_DAY));
  const [anchor, setAnchor] = useState('');

  useEffect(() => {
    const record = current.data;
    if (!record) return;
    setFrequency(record.frequency);
    setFirstDay(String(record.days?.[0] ?? 15));
    setSecondDay(String(record.days?.[1] ?? LAST_DAY));
    setAnchor(record.anchorDate ?? '');
  }, [current.data]);

  const toRecord = (): Omit<PayScheduleRecord, 'effectiveFrom' | 'effectiveTo'> => ({
    frequency,
    days:
      frequency === 'semi_monthly'
        ? [Number(firstDay), Number(secondDay)]
        : frequency === 'monthly'
          ? [Number(firstDay)]
          : null,
    anchorDate: usesDaysOfMonth(frequency) ? null : anchor || null,
    nonWorkingDayPolicy: 'previous-business-day',
  });

  return (
    <Surface padding="md">
      <Stack gap="sm">
        {current.data === null ? (
          <Text variant="caption" tone="textSecondary">
            {strings.income.defaultSchedule}
          </Text>
        ) : null}
        <OptionPicker
          accessibilityLabel={strings.income.frequency}
          options={frequencyOptions}
          value={frequency}
          onChange={setFrequency}
        />
        {usesDaysOfMonth(frequency) ? (
          <Stack direction="row" gap="sm">
            <Stack fill>
              <TextField
                label={frequency === 'monthly' ? strings.income.day : strings.income.firstDay}
                value={firstDay}
                onChangeText={setFirstDay}
                inputMode="numeric"
                maxLength={2}
              />
            </Stack>
            {frequency === 'semi_monthly' ? (
              <Stack fill>
                <TextField
                  label={strings.income.secondDay}
                  value={secondDay}
                  onChangeText={setSecondDay}
                  inputMode="numeric"
                  maxLength={2}
                />
              </Stack>
            ) : null}
          </Stack>
        ) : (
          <DateField label={strings.income.anchor} value={anchor} onChange={setAnchor} />
        )}
        <Text variant="caption" tone="textSecondary">
          {strings.income.scheduleHint}
        </Text>
        {save.error ? (
          <Text tone="danger" accessibilityRole="alert">
            {errorMessage(save.error)}
          </Text>
        ) : null}
        <Button
          label={strings.income.saveSchedule}
          variant="inverse"
          onPress={() => save.mutate(toRecord())}
          loading={save.isPending}
          fullWidth
        />
      </Stack>
    </Surface>
  );
}

const DEFAULT_FREQUENCY: PayFrequency = 'semi_monthly';

/** Frecuencia de pago de la persona (15 y último si no ha guardado otra). */
const useMyFrequency = (): PayFrequency => useMyPaySchedule().data?.frequency ?? DEFAULT_FREQUENCY;

const parsePesos = (text: string): Money | null => {
  const money = Money.fromPesos(Number(text.replace(/,/g, '')));
  return money.ok && !money.value.isZero() ? money.value : null;
};

/** Alta o edición de un ingreso; el monto se puede capturar al mes o por día de pago. */
function IncomeForm({
  income,
  onDone,
}: {
  readonly income?: Income;
  readonly onDone?: () => void;
}) {
  const { save } = useIncomeActions();
  const frequency = useMyFrequency();
  const period = strings.income.perPeriod[frequency];
  const [name, setName] = useState(income?.name ?? '');
  const [amount, setAmount] = useState(income ? String(income.amount.toPesos()) : '');
  const [basis, setBasis] = useState<IncomeAmountBasis>(income ? 'per-payday' : 'monthly');
  const [kind, setKind] = useState<IncomeKind>(income?.kind ?? 'fixed');
  const money = parsePesos(amount);
  const perPayday = money ? perPaydayAmount(money, basis, frequency) : null;
  const showConversion = perPayday !== null && frequency !== 'monthly';

  const submit = () => {
    if (!perPayday) return;
    save.mutate(
      {
        input: { name: name.trim(), amount: perPayday, kind },
        ...(income ? { id: income.id } : {}),
      },
      {
        onSuccess: () => {
          if (onDone) return onDone();
          setName('');
          setAmount('');
        },
      },
    );
  };

  return (
    <Surface padding="md">
      <Stack gap="sm">
        {income ? <Text variant="bodyStrong">{strings.income.editTitle(income.name)}</Text> : null}
        <TextField
          label={strings.income.name}
          placeholder={strings.income.namePlaceholder}
          value={name}
          onChangeText={setName}
        />
        <TextField
          label={strings.income.amount}
          value={amount}
          onChangeText={setAmount}
          inputMode="decimal"
        />
        {frequency !== 'monthly' ? (
          <OptionPicker
            accessibilityLabel={strings.income.basis}
            options={[
              { value: 'monthly', label: strings.income.basisMonthly },
              { value: 'per-payday', label: strings.income.basisPerPayday(period) },
            ]}
            value={basis}
            onChange={setBasis}
          />
        ) : null}
        {showConversion ? (
          <Text variant="caption" tone="textSecondary">
            {strings.income.willReceive(formatCurrency(perPayday.cents), period)}
          </Text>
        ) : null}
        <OptionPicker
          accessibilityLabel={strings.income.kind}
          options={[
            { value: 'fixed', label: strings.income.fixedKind },
            { value: 'variable', label: strings.income.variableKind },
          ]}
          value={kind}
          onChange={setKind}
        />
        {save.error ? (
          <Text tone="danger" accessibilityRole="alert">
            {errorMessage(save.error)}
          </Text>
        ) : null}
        <Button
          label={income ? strings.income.saveChanges : strings.income.add}
          {...(income ? {} : { icon: 'plus' as const })}
          onPress={submit}
          loading={save.isPending}
          disabled={!name.trim() || !perPayday}
          fullWidth
        />
        {onDone ? <Button label={strings.income.cancel} variant="ghost" onPress={onDone} /> : null}
      </Stack>
    </Surface>
  );
}

function IncomeRow({ income, onEdit }: { readonly income: Income; readonly onEdit: () => void }) {
  const { remove } = useIncomeActions();
  const myId = useCurrentUser()?.id;
  const frequency = useMyFrequency();
  const kindLabel =
    income.kind === 'fixed' ? strings.income.fixedKind : strings.income.variableKind;
  // La frecuencia guardada es la propia; los ingresos de la pareja se muestran por día de pago.
  const isMine = income.userId === myId;
  const subtitle = isMine
    ? [
        kindLabel,
        strings.income.perPeriod[frequency],
        ...(frequency === 'monthly'
          ? []
          : [
              strings.income.perMonth(
                formatCurrency(monthlyFromPerPayday(income.amount, frequency).cents),
              ),
            ]),
      ].join(' · ')
    : `${kindLabel} · ${strings.income.perPayday}`;
  return (
    <ListRow
      title={income.name}
      subtitle={subtitle}
      trailing={
        <Stack direction="row" gap="xs" align="center">
          <MoneyText cents={income.amount.cents} variant="bodyStrong" />
          {isMine ? <Button label={strings.income.edit} variant="ghost" onPress={onEdit} /> : null}
          {isMine ? (
            <Button
              label={strings.income.remove}
              variant="ghost"
              onPress={() => remove.mutate(income.id)}
            />
          ) : null}
        </Stack>
      }
    />
  );
}

export function IncomeScreen({ onBack }: { readonly onBack: () => void }) {
  const incomes = useIncomes();
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = incomes.data?.find((income) => income.id === editingId);
  return (
    <Screen>
      <ScreenHeader title={strings.income.title} onBack={onBack} />
      <Section title={strings.income.schedule}>
        <PayScheduleForm />
      </Section>
      <QueryState query={incomes}>
        {(incomes.data ?? []).length > 0 ? (
          <Section title={strings.income.incomes} card>
            {(incomes.data ?? []).map((income) => (
              <IncomeRow key={income.id} income={income} onEdit={() => setEditingId(income.id)} />
            ))}
          </Section>
        ) : null}
      </QueryState>
      {editing ? (
        <IncomeForm key={editing.id} income={editing} onDone={() => setEditingId(null)} />
      ) : (
        <IncomeForm />
      )}
    </Screen>
  );
}
