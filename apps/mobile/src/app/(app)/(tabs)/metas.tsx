import { router } from 'expo-router';
import { GoalsScreen } from '@/features/planning';

export default function GoalsRoute() {
  return (
    <GoalsScreen
      onAdd={() => router.push('/metas/nueva')}
      onOpenGoal={(id) => router.push({ pathname: '/metas/[id]', params: { id } })}
    />
  );
}
