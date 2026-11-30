import { router } from 'expo-router';
import { GoalFormScreen } from '@/features/planning';

export default function NewGoalRoute() {
  return (
    <GoalFormScreen
      onDone={(goalId) =>
        goalId ? router.replace({ pathname: '/metas/[id]', params: { id: goalId } }) : router.back()
      }
    />
  );
}
