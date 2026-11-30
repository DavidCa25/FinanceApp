import { router, useLocalSearchParams } from 'expo-router';
import { GoalDetailScreen } from '@/features/planning';

export default function GoalDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <GoalDetailScreen id={id} onBack={() => router.back()} />;
}
