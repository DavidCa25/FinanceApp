import type { GoalContribution } from '@nido/application';
import type { GoalPlanEntry } from '@nido/domain';
import { Money, splitExpense } from '@nido/domain';
import {
  Button,
  ConfirmButton,
  formatCurrency,
  ListRow,
  MoneyText,
  ProgressBar,
  Screen,
  ScreenHeader,
  Section,
  SegmentedControl,
  Stack,
  Surface,
  Text,
  TextField,
} from '@nido/ui';
import { useState } from 'react';
import { QueryState } from '@/shared/components/query-state';
import { formatShortDate } from '@/shared/format/dates';
import { useGoalActions, useGoalPlan } from '../hooks/use-planning';
import { strings } from '../strings';

const toDate = (iso: string) => new Date(`${iso}T12:00:00`);

function PlanEntryRow({ entry }: { readonly entry: GoalPlanEntry }) {
  const date = formatShortDate(toDate(entry.date.toISO()));
  if (entry.kind === 'milestone') {
    return (
      <ListRow
        title={strings.goalDetail.milestoneRow(entry.label)}
        subtitle={`${date} · ${strings.goalDetail.balance(formatCurrency(entry.balance.cents))}`}
        trailing={<MoneyText cents={-entry.amount.cents} variant="bodyStrong" tone="success" />}
      />
    );
  }
  return (
    <ListRow
      title={date}
      subtitle={strings.goalDetail.balance(formatCurrency(entry.balance.cents))}
      trailing={<MoneyText cents={entry.amount.cents} variant="bodyStrong" />}
    />
  );
}

function ContributionRow({ contribution }: { readonly contribution: GoalContribution }) {
  const { removeContribution } = useGoalActions();
  return (
    <ListRow
      title={strings.goalDetail.contributionRow(formatShortDate(toDate(contribution.on.toISO())))}
      trailing={
        <Stack gap="xxs" align="flex-end">
          <MoneyText cents={contribution.amount.cents} variant="bodyStrong" />
          <ConfirmButton
            label={strings.goalDetail.removeContribution}
            question={strings.goalDetail.removeContributionQuestion}
            confirmLabel={strings.goalDetail.removeContributionConfirm}
            onConfirm={() => removeContribution.mutate(contribution.id)}
            loading={removeContribution.isPending}
          />
        </Stack>
      }
    />
  );
}

export function GoalDetailScreen({
  id,
  onBack,
  onEdit,
}: {
  readonly id: string;
  readonly onBack: () => void;
  readonly onEdit: () => void;
}) {
  const plan = useGoalPlan(id);
  const { contribute, archive } = useGoalActions();
  const [split, setSplit] = useState<'one' | 'two'>('one');
  const [amount, setAmount] = useState('');
  const data = plan.data;
  const perPeriod = data?.plan?.perPeriod ?? Money.zero();
  const shares = splitExpense(perPeriod, 'equal');
  const eachOne = shares.ok ? shares.value.payer : perPeriod;

  const submitContribution = () => {
    const money = Money.fromPesos(Number(amount.replace(/,/g, '')));
    if (money.ok)
      contribute.mutate({ goalId: id, amount: money.value }, { onSuccess: () => setAmount('') });
  };

  return (
    <Screen>
      <ScreenHeader title={data?.goal.name ?? ''} onBack={onBack} />
      <QueryState query={plan}>
        {data ? (
          <Stack gap="md">
            <ProgressBar
              value={data.progress}
              tone="inverse"
              accessibilityLabel={`${Math.round(data.progress * 100)}% ahorrado`}
            />
            <Text tone="textSecondary">
              {strings.goals.progress(
                formatCurrency(data.goal.saved.cents),
                formatCurrency(data.goal.target.cents),
                formatShortDate(toDate(data.goal.dueDate.toISO())),
              )}
            </Text>

            {data.plan?.alreadyReached ? (
              <Surface tone="success">
                <Text tone="success">{strings.goalDetail.reached}</Text>
              </Surface>
            ) : data.plan ? (
              <Surface tone="emphasis" radius="xxl" padding="lg">
                <Stack gap="sm">
                  <Text tone="onEmphasis">{strings.goalDetail.perPeriod}</Text>
                  <MoneyText cents={perPeriod.cents} variant="hero" tone="onEmphasis" />
                  <Text tone="accent">
                    {split === 'two'
                      ? strings.goalDetail.eachOne(formatCurrency(eachOne.cents))
                      : strings.goalDetail.periods(data.plan.periods)}
                  </Text>
                  <SegmentedControl
                    accessibilityLabel={strings.goalDetail.splitBetweenTwo}
                    value={split}
                    onChange={setSplit}
                    options={[
                      { value: 'one', label: strings.goals.mine },
                      { value: 'two', label: strings.goalDetail.splitBetweenTwo },
                    ]}
                  />
                </Stack>
              </Surface>
            ) : (
              <Surface tone="danger">
                <Text tone="danger">{strings.goalDetail.noPeriods}</Text>
              </Surface>
            )}

            <Section title={strings.goalDetail.contributeLabel}>
              <Stack direction="row" gap="sm" align="flex-end">
                <Stack fill>
                  <TextField
                    label={strings.goalDetail.contributeLabel}
                    value={amount}
                    onChangeText={setAmount}
                    inputMode="decimal"
                  />
                </Stack>
                <Button
                  label={strings.goalDetail.contribute}
                  onPress={submitContribution}
                  loading={contribute.isPending}
                  disabled={!amount.trim()}
                />
              </Stack>
            </Section>

            {data.plan && data.plan.entries.length > 0 ? (
              <Section title={strings.goalDetail.schedule} card>
                {data.plan.entries.map((entry) => (
                  <PlanEntryRow key={`${entry.kind}-${entry.date.toISO()}`} entry={entry} />
                ))}
              </Section>
            ) : null}

            {data.goal.contributions.length > 0 ? (
              <Section title={strings.goalDetail.contributions} card>
                {data.goal.contributions.map((contribution) => (
                  <ContributionRow key={contribution.id} contribution={contribution} />
                ))}
              </Section>
            ) : null}

            <Button
              label={strings.goalDetail.edit}
              variant="secondary"
              onPress={onEdit}
              fullWidth
            />
            <ConfirmButton
              label={strings.goalDetail.archive}
              question={strings.goalDetail.archiveQuestion}
              confirmLabel={strings.goalDetail.archiveConfirm}
              onConfirm={() => archive.mutate(id, { onSuccess: onBack })}
              loading={archive.isPending}
            />
          </Stack>
        ) : null}
      </QueryState>
    </Screen>
  );
}
