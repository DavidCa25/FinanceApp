import { type BudgetConcept, CONCEPT_GROUP, Money } from '@nido/domain';
import {
  Button,
  formatCurrency,
  ProgressBar,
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
import { formatShortDate } from '@/shared/format/dates';
import { useBudgetOverview, useMyPaySchedule, useSaveBudget } from '../hooks/use-planning';
import { conceptLabel, groupLabel, strings } from '../strings';

const GROUP_ORDER = ['needs', 'wants', 'future'] as const;
const CENTS_PER_PESO = 100;
const toDate = (iso: string) => new Date(`${iso}T12:00:00`);

export function BudgetScreen({ onBack }: { readonly onBack: () => void }) {
  const overview = useBudgetOverview();
  const save = useSaveBudget();
  const frequency = useMyPaySchedule().data?.frequency ?? 'semi_monthly';
  const [amounts, setAmounts] = useState<Partial<Record<BudgetConcept, string>>>({});

  useEffect(() => {
    if (!overview.data) return;
    setAmounts(
      Object.fromEntries(
        overview.data.concepts.map((item) => [
          item.concept,
          String(item.assigned.cents / CENTS_PER_PESO),
        ]),
      ),
    );
  }, [overview.data]);

  const submit = () => {
    const allocations: Partial<Record<BudgetConcept, Money>> = {};
    for (const [concept, text] of Object.entries(amounts)) {
      const money = Money.fromPesos(Number((text ?? '0').replace(/,/g, '')) || 0);
      if (money.ok) allocations[concept as BudgetConcept] = money.value;
    }
    save.mutate(allocations);
  };

  const data = overview.data;
  return (
    <Screen>
      <ScreenHeader
        title={strings.budget.title}
        onBack={onBack}
        {...(data
          ? {
              subtitle: strings.budget.period(
                formatShortDate(toDate(data.period.range.start.toISO())),
                formatShortDate(toDate(data.period.range.end.toISO())),
              ),
            }
          : {})}
      />
      <QueryState query={overview}>
        {data ? (
          <Stack gap="md">
            <Text variant="caption" tone="textSecondary">
              {strings.budget.amountsPer(strings.income.perPeriod[frequency])}
            </Text>
            {data.isSuggested ? (
              <Surface tone="success">
                <Text tone="success">{strings.budget.suggested}</Text>
              </Surface>
            ) : null}
            {GROUP_ORDER.map((group) => (
              <Section key={group} title={groupLabel[group]}>
                <Surface padding="md">
                  <Stack gap="md">
                    {data.concepts
                      .filter((item) => CONCEPT_GROUP[item.concept] === group)
                      .map((item) => (
                        <Stack key={item.concept} gap="xs">
                          <Stack direction="row" justify="space-between" align="flex-end" gap="sm">
                            <Stack fill>
                              <TextField
                                label={conceptLabel[item.concept]}
                                value={amounts[item.concept] ?? ''}
                                onChangeText={(text) =>
                                  setAmounts((current) => ({ ...current, [item.concept]: text }))
                                }
                                inputMode="decimal"
                              />
                            </Stack>
                          </Stack>
                          <ProgressBar
                            value={item.ratio}
                            tone={item.overspent ? 'danger' : 'inverse'}
                            height={6}
                            accessibilityLabel={`${conceptLabel[item.concept]}: ${strings.budget.progress(formatCurrency(item.spent.cents), formatCurrency(item.assigned.cents))}`}
                          />
                          <Text
                            variant="caption"
                            tone={item.overspent ? 'danger' : 'textSecondary'}
                          >
                            {item.overspent
                              ? strings.budget.over(formatCurrency(-item.remaining.cents))
                              : strings.budget.progress(
                                  formatCurrency(item.spent.cents),
                                  formatCurrency(item.assigned.cents),
                                )}
                          </Text>
                        </Stack>
                      ))}
                  </Stack>
                </Surface>
              </Section>
            ))}
            <Surface tone="emphasis">
              <Text tone="onEmphasis">{strings.budget.payYourselfFirst}</Text>
            </Surface>
            {save.error ? (
              <Text tone="danger" accessibilityRole="alert">
                {errorMessage(save.error)}
              </Text>
            ) : null}
            <Button
              label={strings.budget.save}
              onPress={submit}
              loading={save.isPending}
              fullWidth
            />
          </Stack>
        ) : null}
      </QueryState>
    </Screen>
  );
}
