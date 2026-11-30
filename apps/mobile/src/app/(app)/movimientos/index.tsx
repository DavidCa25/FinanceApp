import { router } from 'expo-router';
import { MovementsScreen } from '@/features/transactions';

export default function MovementsRoute() {
  return (
    <MovementsScreen
      onBack={() => router.back()}
      onOpenTransaction={(id) => router.push({ pathname: '/movimientos/[id]', params: { id } })}
    />
  );
}
