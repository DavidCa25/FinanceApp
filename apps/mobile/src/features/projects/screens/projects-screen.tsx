import {
  Button,
  Chip,
  EmptyState,
  formatCurrency,
  ListRow,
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
import { useProjectActions, useProjects } from '../hooks/use-projects';
import { strings } from '../strings';

function AddProject() {
  const { create } = useProjectActions();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  return (
    <Section title={strings.list.addTitle}>
      <Surface padding="md">
        <Stack gap="sm">
          <TextField
            label={strings.list.name}
            placeholder={strings.list.namePlaceholder}
            value={name}
            onChangeText={setName}
          />
          <TextField
            label={strings.list.emoji}
            value={emoji}
            onChangeText={setEmoji}
            maxLength={4}
          />
          <Chip
            label={strings.list.private}
            selected={isPrivate}
            onPress={() => setIsPrivate((value) => !value)}
          />
          {create.error ? (
            <Text tone="danger" accessibilityRole="alert">
              {errorMessage(create.error)}
            </Text>
          ) : null}
          <Button
            label={strings.list.create}
            disabled={!name.trim()}
            loading={create.isPending}
            onPress={() =>
              create.mutate(
                { name, emoji: emoji.trim() || null, visibility: isPrivate ? 'private' : 'shared' },
                {
                  onSuccess: () => {
                    setName('');
                    setEmoji('');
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

/** Proyectos con lo gastado este mes y en total. */
export function ProjectsScreen({
  onBack,
  onOpen,
}: {
  readonly onBack: () => void;
  readonly onOpen: (id: string) => void;
}) {
  const projects = useProjects();
  const items = projects.data ?? [];
  return (
    <Screen>
      <ScreenHeader title={strings.list.title} onBack={onBack} />
      <Text tone="textSecondary">{strings.list.intro}</Text>
      <QueryState query={projects}>
        {items.length === 0 ? (
          <EmptyState icon="goal" title={strings.list.emptyTitle} body={strings.list.emptyBody} />
        ) : (
          <Section title={strings.list.title} card>
            {items.map(({ project, thisMonth, total }) => (
              <ListRow
                key={project.id}
                title={project.emoji ? `${project.emoji} ${project.name}` : project.name}
                subtitle={`${strings.list.thisMonth(formatCurrency(thisMonth.cents))} · ${strings.list.total(formatCurrency(total.cents))}`}
                onPress={() => onOpen(project.id)}
              />
            ))}
          </Section>
        )}
      </QueryState>
      <AddProject />
    </Screen>
  );
}
