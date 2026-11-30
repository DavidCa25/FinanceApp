import type { IncomeKind } from '@nido/application';
import { Money, type PayFrequency, type PayScheduleRecord } from '@nido/domain';
import {
  Button,
  ChipGroup,
  DateField,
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
import { useEffect, useState } from 'react';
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
        <ChipGroup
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

function NewIncomeForm() {
  const { save } = useIncomeActions();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [kind, setKind] = useState<IncomeKind>('fixed');

  const submit = () => {
    const money = Money.fromPesos(Number(amount.replace(/,/g, '')));
    if (!money.ok) return;
    save.mutate(
      { input: { name, amount: money.value, kind } },
      {
        onSuccess: () => {
          setName('');
          setAmount('');
        },
      },
    );
  };

  return (
    <Surface padding="md">
      <Stack gap="sm">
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
        <ChipGroup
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
          label={strings.income.add}
          icon="plus"
          onPress={submit}
          loading={save.isPending}
          disabled={!name.trim() || !amount.trim()}
          fullWidth
        />
      </Stack>
    </Surface>
  );
}

export function IncomeScreen({ onBack }: { readonly onBack: () => void }) {
  const incomes = useIncomes();
  const { remove } = useIncomeActions();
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
              <ListRow
                key={income.id}
                title={income.name}
                subtitle={`${income.kind === 'fixed' ? strings.income.fixedKind : strings.income.variableKind} · ${strings.income.perPayday}`}
                trailing={
                  <Stack direction="row" gap="sm" align="center">
                    <MoneyText cents={income.amount.cents} variant="bodyStrong" />
                    <Button
                      label={strings.income.remove}
                      variant="ghost"
                      onPress={() => remove.mutate(income.id)}
                    />
                  </Stack>
                }
              />
            ))}
          </Section>
        ) : null}
      </QueryState>
      <NewIncomeForm />
    </Screen>
  );
}
