import { Button, EmptyState, Screen, ScreenHeader, Stack } from '@nido/ui';
import { QueryState } from '@/shared/components/query-state';
import { GoalCard } from '../components/goal-card';
import { useGoals } from '../hooks/use-planning';
import { strings } from '../strings';

export function GoalsScreen({
  onAdd,
  onOpenGoal,
}: {
  readonly onAdd: () => void;
  readonly onOpenGoal: (id: string) => void;
}) {
  const goals = useGoals();
  const items = goals.data ?? [];
  return (
    <Screen>
      <ScreenHeader
        title={strings.goals.title}
        trailing={
          <Button label={strings.goals.add} icon="plus" variant="inverse" onPress={onAdd} />
        }
      />
      <QueryState query={goals}>
        {items.length === 0 ? (
          <EmptyState
            icon="goal"
            title={strings.goals.emptyTitle}
            body={strings.goals.emptyBody}
            actionLabel={strings.goals.add}
            onAction={onAdd}
          />
        ) : (
          <Stack gap="sm">
            {items.map((item) => (
              <GoalCard key={item.goal.id} item={item} onPress={() => onOpenGoal(item.goal.id)} />
            ))}
          </Stack>
        )}
      </QueryState>
    </Screen>
  );
}
