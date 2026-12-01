import { router, useLocalSearchParams } from 'expo-router';
import { GoalFormScreen } from '@/features/planning';

export default function EditGoalRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <GoalFormScreen id={id} onDone={() => router.back()} />;
}
