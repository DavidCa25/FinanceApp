import {
  Button,
  formatCurrency,
  ListRow,
  MoneyText,
  ProgressBar,
  Screen,
  ScreenHeader,
  Section,
  Stack,
  Surface,
  Text,
} from '@nido/ui';
import { QueryState } from '@/shared/components/query-state';
import { formatShortDate } from '@/shared/format/dates';
import { useProjectActions, useProjectDetail } from '../hooks/use-projects';
import { strings } from '../strings';

/** Un proyecto: cuánto se ha gastado, en qué, y sus metas. */
export function ProjectDetailScreen({
  id,
  onBack,
}: {
  readonly id: string;
  readonly onBack: () => void;
}) {
  const detail = useProjectDetail(id);
  const { archive } = useProjectActions();
  const data = detail.data;
  const title = data
    ? data.project.emoji
      ? `${data.project.emoji} ${data.project.name}`
      : data.project.name
    : '';
  return (
    <Screen>
      <ScreenHeader title={title} onBack={onBack} />
      <QueryState query={detail}>
        <Surface
          tone="emphasis"
          radius="xxl"
          padding="lg"
          accessibilityLabel={strings.detail.total}
        >
          <Stack gap="xs">
            <Text tone="onEmphasis">{strings.detail.total}</Text>
            <MoneyText cents={data?.total.cents ?? 0} variant="hero" tone="onEmphasis" />
          </Stack>
        </Surface>
        {(data?.goals ?? []).length > 0 ? (
          <Section title={strings.detail.goals}>
            <Surface padding="md">
              <Stack gap="sm">
                {(data?.goals ?? []).map((goal) => (
                  <Stack key={goal.id} gap="xxs">
                    <Text>{goal.name}</Text>
                    <ProgressBar value={goal.progress} accessibilityLabel={goal.name} />
                  </Stack>
                ))}
              </Stack>
            </Surface>
          </Section>
        ) : null}
        <Section title={strings.detail.movements} card>
          {(data?.movements ?? []).length === 0 ? (
            <Text tone="textSecondary">{strings.detail.noMovements}</Text>
          ) : (
            (data?.movements ?? []).map((movement) => (
              <ListRow
                key={movement.id}
                title={`${movement.merchant} · ${formatCurrency(movement.amount.cents)}`}
                subtitle={formatShortDate(movement.occurredAt)}
              />
            ))
          )}
        </Section>
      </QueryState>
      <Button
        label={strings.detail.archive}
        variant="ghost"
        onPress={() => archive.mutate(id, { onSuccess: onBack })}
      />
    </Screen>
  );
}
