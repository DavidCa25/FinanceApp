import type { RuleSettings } from '@nido/application';
import { DEFAULT_ALERT_THRESHOLDS, Money } from '@nido/domain';
import { Button, Screen, ScreenHeader, Stack, Surface, Text, TextField } from '@nido/ui';
import { useEffect, useState } from 'react';
import { QueryState } from '@/shared/components/query-state';
import { errorMessage } from '@/shared/data/result-query';
import { useRuleSettings, useSaveRuleSettings } from '../hooks/use-control';
import { strings } from '../strings';

const DEFAULT_SMALL_SPEND_CAP_PESOS = 800;
const DEFAULT_SMALL_SPEND_TICKET_PESOS = 150;

type FormValues = Record<
  | 'creditVsIncomePercent'
  | 'cardLimitPercent'
  | 'installmentsVsIncomePercent'
  | 'maxSubscriptionsPerKind'
  | 'paymentReminderDays'
  | 'smallSpendCap'
  | 'smallSpendMaxTicket',
  string
>;

const FIELDS: ReadonlyArray<{ key: keyof FormValues; label: string }> = [
  { key: 'creditVsIncomePercent', label: strings.rules.creditVsIncome },
  { key: 'cardLimitPercent', label: strings.rules.cardLimit },
  { key: 'installmentsVsIncomePercent', label: strings.rules.installments },
  { key: 'maxSubscriptionsPerKind', label: strings.rules.maxSubscriptions },
  { key: 'paymentReminderDays', label: strings.rules.reminderDays },
  { key: 'smallSpendCap', label: strings.rules.smallSpendCap },
  { key: 'smallSpendMaxTicket', label: strings.rules.smallSpendTicket },
];

const toForm = (settings: RuleSettings | null): FormValues => ({
  creditVsIncomePercent: String(
    settings?.creditVsIncomePercent ?? DEFAULT_ALERT_THRESHOLDS.creditVsIncomePercent,
  ),
  cardLimitPercent: String(settings?.cardLimitPercent ?? DEFAULT_ALERT_THRESHOLDS.cardLimitPercent),
  installmentsVsIncomePercent: String(
    settings?.installmentsVsIncomePercent ?? DEFAULT_ALERT_THRESHOLDS.installmentsVsIncomePercent,
  ),
  maxSubscriptionsPerKind: String(
    settings?.maxSubscriptionsPerKind ?? DEFAULT_ALERT_THRESHOLDS.maxSubscriptionsPerKind,
  ),
  paymentReminderDays: String(
    settings?.paymentReminderDays ?? DEFAULT_ALERT_THRESHOLDS.paymentReminderDays,
  ),
  smallSpendCap: String(
    settings ? settings.smallSpendCap.toPesos() : DEFAULT_SMALL_SPEND_CAP_PESOS,
  ),
  smallSpendMaxTicket: String(
    settings ? settings.smallSpendMaxTicket.toPesos() : DEFAULT_SMALL_SPEND_TICKET_PESOS,
  ),
});

const pesosOf = (text: string): Money => {
  const money = Money.fromPesos(Number(text));
  return money.ok ? money.value : Money.zero();
};

const fromForm = (values: FormValues): RuleSettings => ({
  creditVsIncomePercent: Number(values.creditVsIncomePercent),
  cardLimitPercent: Number(values.cardLimitPercent),
  installmentsVsIncomePercent: Number(values.installmentsVsIncomePercent),
  maxSubscriptionsPerKind: Number(values.maxSubscriptionsPerKind),
  paymentReminderDays: Number(values.paymentReminderDays),
  smallSpendCap: pesosOf(values.smallSpendCap),
  smallSpendMaxTicket: pesosOf(values.smallSpendMaxTicket),
});

export function RulesScreen({ onBack }: { readonly onBack: () => void }) {
  const settings = useRuleSettings();
  const save = useSaveRuleSettings();
  const [values, setValues] = useState<FormValues>(() => toForm(null));

  useEffect(() => {
    if (settings.isSuccess) setValues(toForm(settings.data));
  }, [settings.isSuccess, settings.data]);

  return (
    <Screen>
      <ScreenHeader title={strings.rules.title} onBack={onBack} />
      <Text tone="textSecondary">{strings.rules.intro}</Text>
      <QueryState query={settings}>
        <Surface padding="md">
          <Stack gap="sm">
            {FIELDS.map((field) => (
              <TextField
                key={field.key}
                label={field.label}
                value={values[field.key]}
                inputMode="decimal"
                onChangeText={(text) => setValues((current) => ({ ...current, [field.key]: text }))}
              />
            ))}
            {save.error ? (
              <Text tone="danger" accessibilityRole="alert">
                {errorMessage(save.error)}
              </Text>
            ) : null}
            {save.isSuccess ? <Text tone="success">{strings.rules.saved}</Text> : null}
            <Button
              label={strings.rules.save}
              onPress={() => save.mutate(fromForm(values))}
              loading={save.isPending}
              fullWidth
            />
          </Stack>
        </Surface>
      </QueryState>
    </Screen>
  );
}
