import type { Project } from '@nido/application';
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
  Stack,
  Surface,
  Text,
  TextField,
} from '@nido/ui';
import { useState } from 'react';
import { QueryState } from '@/shared/components/query-state';
import { errorMessage } from '@/shared/data/result-query';
import { formatShortDate } from '@/shared/format/dates';
import { useProjectActions, useProjectDetail } from '../hooks/use-projects';
import { strings } from '../strings';

/** Cambiar el nombre o el emoji de un proyecto. */
function ProjectNameForm({
  project,
  onDone,
}: {
  readonly project: Project;
  readonly onDone: () => void;
}) {
  const { update } = useProjectActions();
  const [name, setName] = useState(project.name);
  const [emoji, setEmoji] = useState(project.emoji ?? '');
  return (
    <Surface padding="md">
      <Stack gap="sm">
        <TextField label={strings.list.name} value={name} onChangeText={setName} />
        <TextField label={strings.list.emoji} value={emoji} onChangeText={setEmoji} maxLength={8} />
        {update.error ? (
          <Text tone="danger" accessibilityRole="alert">
            {errorMessage(update.error)}
          </Text>
        ) : null}
        <Button
          label={strings.detail.saveChanges}
          disabled={!name.trim()}
          loading={update.isPending}
          onPress={() =>
            update.mutate(
              {
                id: project.id,
                input: { name, emoji: emoji.trim() || null, visibility: project.visibility },
              },
              { onSuccess: onDone },
            )
          }
          fullWidth
        />
        <Button label={strings.detail.cancel} variant="ghost" onPress={onDone} />
      </Stack>
    </Surface>
  );
}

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
  const [editing, setEditing] = useState(false);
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
      {data && editing ? (
        <ProjectNameForm project={data.project} onDone={() => setEditing(false)} />
      ) : (
        <Button label={strings.detail.edit} variant="secondary" onPress={() => setEditing(true)} />
      )}
      <ConfirmButton
        label={strings.detail.archive}
        question={strings.detail.archiveQuestion}
        confirmLabel={strings.detail.archiveConfirm}
        onConfirm={() => archive.mutate(id, { onSuccess: onBack })}
        loading={archive.isPending}
      />
    </Screen>
  );
}
