import type { InvestmentKind } from '@nido/application';
import {
  BarList,
  Button,
  ChipGroup,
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
import { useInvestmentActions, useNetWorth } from '../hooks/use-wealth';
import { investmentKindOptions, strings } from '../strings';

function AddInvestment() {
  const { save } = useInvestmentActions();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<InvestmentKind>('cetes');
  const [value, setValue] = useState('');
  const [contributed, setContributed] = useState('');
  const current = moneyFromInput(value);
  return (
    <Section title={strings.netWorth.addTitle}>
      <Surface padding="md">
        <Stack gap="sm">
          <TextField
            label={strings.netWorth.name}
            placeholder={strings.netWorth.namePlaceholder}
            value={name}
            onChangeText={setName}
          />
          <ChipGroup
            accessibilityLabel={strings.netWorth.kind}
            options={investmentKindOptions}
            value={kind}
            onChange={setKind}
          />
          <TextField
            label={strings.netWorth.value}
            value={value}
            onChangeText={setValue}
            inputMode="decimal"
          />
          <TextField
            label={strings.netWorth.contributed}
            value={contributed}
            onChangeText={setContributed}
            inputMode="decimal"
          />
          {save.error ? (
            <Text tone="danger" accessibilityRole="alert">
              {errorMessage(save.error)}
            </Text>
          ) : null}
          <Button
            label={strings.netWorth.save}
            disabled={!current || !name.trim()}
            loading={save.isPending}
            onPress={() =>
              current &&
              save.mutate(
                {
                  name,
                  kind,
                  currentValue: current,
                  contributed: moneyFromInput(contributed),
                  visibility: 'shared',
                },
                {
                  onSuccess: () => {
                    setName('');
                    setValue('');
                    setContributed('');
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

/** Patrimonio neto, inversiones e historia mensual. */
export function NetWorthScreen({ onBack }: { readonly onBack: () => void }) {
  const worth = useNetWorth();
  const { remove } = useInvestmentActions();
  const data = worth.data;
  return (
    <Screen>
      <ScreenHeader title={strings.netWorth.title} onBack={onBack} />
      <Text tone="textSecondary">{strings.netWorth.intro}</Text>
      <QueryState query={worth}>
        <Surface
          tone="emphasis"
          radius="xxl"
          padding="lg"
          accessibilityLabel={strings.netWorth.net}
        >
          <Stack gap="xs">
            <Text tone="onEmphasis">{strings.netWorth.net}</Text>
            <MoneyText cents={data?.netWorth.cents ?? 0} variant="hero" tone="onEmphasis" />
            <Text tone="onEmphasis">{`${strings.netWorth.assets}: ${formatCurrency(data?.assets.cents ?? 0)} · ${strings.netWorth.liabilities}: ${formatCurrency(data?.liabilities.cents ?? 0)}`}</Text>
          </Stack>
        </Surface>
        <Surface padding="md">
          <BarList
            items={[
              { key: 'liquid', label: strings.netWorth.liquid, cents: data?.liquid.cents ?? 0 },
              {
                key: 'invested',
                label: strings.netWorth.invested,
                cents: data?.invested.cents ?? 0,
              },
              { key: 'credit', label: strings.netWorth.credit, cents: data?.creditDebt.cents ?? 0 },
            ]}
          />
        </Surface>
        {data?.liquid.isZero() ? (
          <Text variant="caption" tone="textSecondary">
            {strings.netWorth.balancesHint}
          </Text>
        ) : null}
        {(data?.history ?? []).length > 1 ? (
          <Section title={strings.netWorth.history}>
            <Surface padding="md">
              <BarList
                items={(data?.history ?? []).map((snapshot) => ({
                  key: snapshot.month.toISO(),
                  label: formatIsoDate(snapshot.month.toISO()),
                  cents: Math.max(0, snapshot.assets.cents - snapshot.liabilities.cents),
                }))}
              />
            </Surface>
          </Section>
        ) : null}
        {(data?.investments ?? []).length > 0 ? (
          <Section title={strings.netWorth.investments} card>
            {(data?.investments ?? []).map((investment) => (
              <ListRow
                key={investment.id}
                title={`${investment.name} · ${formatCurrency(investment.currentValue.cents)}`}
                subtitle={
                  investment.contributed
                    ? strings.netWorth.gain(
                        formatCurrency(
                          investment.currentValue.cents - investment.contributed.cents,
                        ),
                      )
                    : undefined
                }
                trailing={
                  <Button
                    label={strings.netWorth.remove}
                    variant="ghost"
                    onPress={() => remove.mutate(investment.id)}
                  />
                }
              />
            ))}
          </Section>
        ) : null}
      </QueryState>
      <AddInvestment />
    </Screen>
  );
}
