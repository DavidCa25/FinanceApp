import { router } from 'expo-router';
import { HomeScreen } from '@/features/planning';

export default function HomeRoute() {
  return (
    <HomeScreen
      onOpenInbox={() => router.push('/bandeja')}
      onOpenGoal={(id) => router.push({ pathname: '/metas/[id]', params: { id } })}
      onOpenGoals={() => router.push('/metas')}
      onOpenIncomes={() => router.push('/ingresos')}
      onOpenBudget={() => router.push('/presupuesto')}
      onOpenAlerts={() => router.push('/avisos')}
      onOpenAdvisor={() => router.push('/consejero')}
    />
  );
}
