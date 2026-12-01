import {
  BarList,
  Button,
  Screen,
  ScreenHeader,
  Section,
  Stack,
  Surface,
  Text,
  TextField,
} from '@nido/ui';
import { useState } from 'react';
import { errorMessage } from '@/shared/data/result-query';
import { moneyFromInput } from '@/shared/format/money-input';
import { useAguinaldoPlans } from '../hooks/use-wealth';
import { strings } from '../strings';

/** Tres planes para el aguinaldo: equilibrado, salir de deudas y ahorrar más. */
export function AguinaldoScreen({ onBack }: { readonly onBack: () => void }) {
  const plans = useAguinaldoPlans();
  const [amount, setAmount] = useState('');
  const money = moneyFromInput(amount);
  return (
    <Screen>
      <ScreenHeader title={strings.aguinaldo.title} onBack={onBack} />
      <Text tone="textSecondary">{strings.aguinaldo.intro}</Text>
      <Surface padding="md">
        <Stack gap="sm">
          <TextField
            label={strings.aguinaldo.amount}
            value={amount}
            onChangeText={setAmount}
            inputMode="decimal"
          />
          <Text variant="caption" tone="textSecondary">
            {strings.aguinaldo.hint}
          </Text>
          {plans.error ? (
            <Text tone="danger" accessibilityRole="alert">
              {errorMessage(plans.error)}
            </Text>
          ) : null}
          <Button
            label={strings.aguinaldo.calculate}
            onPress={() => money && plans.mutate(money)}
            disabled={!money}
            loading={plans.isPending}
            fullWidth
          />
        </Stack>
      </Surface>
      {(plans.data ?? []).map((plan) => (
        <Section key={plan.id} title={plan.title}>
          <Surface padding="md">
            <BarList
              items={plan.lines.map((line) => ({
                key: line.label,
                label: line.label,
                cents: line.amount.cents,
              }))}
              maxCents={money?.cents ?? 0}
            />
          </Surface>
        </Section>
      ))}
    </Screen>
  );
}
