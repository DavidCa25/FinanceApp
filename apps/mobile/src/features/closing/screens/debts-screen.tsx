import type { PayoffPlan } from '@nido/domain';
import {
  Button,
  formatCurrency,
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
import { useDebtPlan } from '../hooks/use-closing';
import { strings } from '../strings';

function PlanCard({ title, plan }: { readonly title: string; readonly plan: PayoffPlan | null }) {
  return (
    <Section title={title}>
      <Surface padding="md">
        {plan ? (
          <Stack gap="xs">
            <Text variant="bodyStrong">{strings.debts.months(plan.months)}</Text>
            <Text tone="textSecondary">
              {strings.debts.interest(formatCurrency(plan.totalInterest.cents))}
            </Text>
            {plan.order.map((item) => (
              <Text key={item.debt.id}>
                {strings.debts.paidOff(item.debt.name, item.paidOffInMonths)}
              </Text>
            ))}
          </Stack>
        ) : (
          <Text tone="danger">{strings.debts.never}</Text>
        )}
      </Surface>
    </Section>
  );
}

/** Plan para salir de deudas: avalancha contra bola de nieve, con fechas e intereses. */
export function DebtsScreen({ onBack }: { readonly onBack: () => void }) {
  const plan = useDebtPlan();
  const [monthly, setMonthly] = useState('');
  const amount = moneyFromInput(monthly);
  const data = plan.data;
  const saved =
    data?.avalanche && data.snowball
      ? data.snowball.totalInterest.cents - data.avalanche.totalInterest.cents
      : 0;
  return (
    <Screen>
      <ScreenHeader title={strings.debts.title} onBack={onBack} />
      <Text tone="textSecondary">{strings.debts.intro}</Text>
      <Surface padding="md">
        <Stack gap="sm">
          <TextField
            label={strings.debts.monthly}
            value={monthly}
            onChangeText={setMonthly}
            inputMode="decimal"
          />
          {plan.error ? (
            <Text tone="danger" accessibilityRole="alert">
              {errorMessage(plan.error)}
            </Text>
          ) : null}
          <Button
            label={strings.debts.calculate}
            onPress={() => amount && plan.mutate(amount)}
            disabled={!amount}
            loading={plan.isPending}
            fullWidth
          />
        </Stack>
      </Surface>
      {data && data.debts.length === 0 ? (
        <Text tone="textSecondary">{strings.debts.noDebts}</Text>
      ) : null}
      {data && data.debts.length > 0 ? (
        <>
          {saved > 0 ? (
            <Text variant="bodyStrong">{strings.debts.savings(formatCurrency(saved))}</Text>
          ) : null}
          <PlanCard title={strings.debts.avalanche} plan={data.avalanche} />
          <PlanCard title={strings.debts.snowball} plan={data.snowball} />
        </>
      ) : null}
    </Screen>
  );
}
