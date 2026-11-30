import type { GoalWithPlan } from '@nido/application';
import { Badge, formatCurrency, ProgressBar, Stack, Surface, Text } from '@nido/ui';
import { Pressable } from 'react-native';
import { formatShortDate } from '@/shared/format/dates';
import { strings } from '../strings';

const toDate = (iso: string) => new Date(`${iso}T12:00:00`);

/** Meta con avance y cuánto apartar por quincena. */
export function GoalCard({
  item,
  onPress,
}: {
  readonly item: GoalWithPlan;
  readonly onPress: () => void;
}) {
  const { goal, plan, progress } = item;
  const due = formatShortDate(toDate(goal.dueDate.toISO()));
  const perPeriod =
    plan && !plan.alreadyReached
      ? strings.goals.perPeriod(formatCurrency(plan.perPeriod.cents))
      : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Meta ${goal.name}`}
      onPress={onPress}
    >
      <Surface padding="md">
        <Stack gap="xs">
          <Stack direction="row" justify="space-between" align="center" gap="xs">
            <Stack fill>
              <Text variant="bodyStrong" numberOfLines={1}>
                {goal.name}
              </Text>
            </Stack>
            <Badge
              label={
                goal.project ??
                (goal.scope === 'shared' ? strings.goals.shared : strings.goals.mine)
              }
            />
          </Stack>
          <ProgressBar
            value={progress}
            tone="inverse"
            accessibilityLabel={`${Math.round(progress * 100)}% de ${goal.name}`}
          />
          <Stack direction="row" justify="space-between">
            <Text variant="caption" tone="textSecondary">
              {strings.goals.progress(
                formatCurrency(goal.saved.cents),
                formatCurrency(goal.target.cents),
                due,
              )}
            </Text>
            {perPeriod ? <Text variant="caption">{perPeriod}</Text> : null}
          </Stack>
        </Stack>
      </Surface>
    </Pressable>
  );
}
