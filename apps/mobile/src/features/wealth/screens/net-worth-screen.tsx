import type { Investment, InvestmentKind } from '@nido/application';
import {
  BarList,
  Button,
  ConfirmButton,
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
import { useCurrentUser } from '@/features/auth';
import { QueryState } from '@/shared/components/query-state';
import { errorMessage } from '@/shared/data/result-query';
import { formatIsoDate, formatShortDate } from '@/shared/format/dates';
import { moneyFromInput } from '@/shared/format/money-input';
import { useInvestmentActions, useNetWorth } from '../hooks/use-wealth';
import { investmentKindOptions, strings } from '../strings';

const pesosText = (money: { toPesos(): number } | null | undefined): string =>
  money ? String(money.toPesos()) : '';

/** Alta de una inversión, o actualización de su valor si recibe `investment`. */
function InvestmentForm({
  investment,
  onDone,
}: {
  readonly investment?: Investment;
  readonly onDone?: () => void;
}) {
  const { save } = useInvestmentActions();
  const [name, setName] = useState(investment?.name ?? '');
  const [kind, setKind] = useState<InvestmentKind>(investment?.kind ?? 'cetes');
  const [value, setValue] = useState(pesosText(investment?.currentValue));
  const [contributed, setContributed] = useState(pesosText(investment?.contributed));
  const current = moneyFromInput(value);
  return (
    <Section
      title={investment ? strings.netWorth.editTitle(investment.name) : strings.netWorth.addTitle}
    >
      <Surface padding="md">
        <Stack gap="sm">
          <TextField
            label={strings.netWorth.name}
            placeholder={strings.netWorth.namePlaceholder}
            value={name}
            onChangeText={setName}
          />
          <OptionPicker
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
            label={investment ? strings.netWorth.saveChanges : strings.netWorth.save}
            disabled={!current || !name.trim()}
            loading={save.isPending}
            onPress={() =>
              current &&
              save.mutate(
                {
                  input: {
                    name,
                    kind,
                    currentValue: current,
                    contributed: moneyFromInput(contributed),
                    visibility: investment?.visibility ?? 'shared',
                  },
                  ...(investment ? { id: investment.id } : {}),
                },
                {
                  onSuccess: () => {
                    if (onDone) return onDone();
                    setName('');
                    setValue('');
                    setContributed('');
                  },
                },
              )
            }
            fullWidth
          />
          {onDone ? (
            <Button label={strings.netWorth.cancel} variant="ghost" onPress={onDone} />
          ) : null}
        </Stack>
      </Surface>
    </Section>
  );
}

/** Patrimonio neto, inversiones e historia mensual. */
export function NetWorthScreen({ onBack }: { readonly onBack: () => void }) {
  const worth = useNetWorth();
  const { remove } = useInvestmentActions();
  const myId = useCurrentUser()?.id;
  const data = worth.data;
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = data?.investments.find((investment) => investment.id === editingId);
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
                subtitle={[
                  ...(investment.contributed
                    ? [
                        strings.netWorth.gain(
                          formatCurrency(
                            investment.currentValue.cents - investment.contributed.cents,
                          ),
                        ),
                      ]
                    : []),
                  strings.netWorth.updated(formatShortDate(investment.updatedAt)),
                ].join(' · ')}
                {...(investment.ownerId === myId
                  ? {
                      trailing: (
                        <Stack gap="xxs" align="flex-end">
                          <Button
                            label={strings.netWorth.edit}
                            variant="ghost"
                            onPress={() => setEditingId(investment.id)}
                          />
                          <ConfirmButton
                            label={strings.netWorth.remove}
                            question={strings.netWorth.removeQuestion}
                            confirmLabel={strings.netWorth.removeConfirm}
                            onConfirm={() => remove.mutate(investment.id)}
                            loading={remove.isPending}
                          />
                        </Stack>
                      ),
                    }
                  : {})}
              />
            ))}
          </Section>
        ) : null}
      </QueryState>
      {editing ? (
        <InvestmentForm key={editing.id} investment={editing} onDone={() => setEditingId(null)} />
      ) : (
        <InvestmentForm />
      )}
    </Screen>
  );
}
