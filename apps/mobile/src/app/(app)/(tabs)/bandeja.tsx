import { router } from 'expo-router';
import { InboxScreen } from '@/features/transactions';

export default function InboxRoute() {
  return (
    <InboxScreen
      onOpenTransaction={(id) => router.push({ pathname: '/movimientos/[id]', params: { id } })}
      onTeach={(id) => router.push({ pathname: '/ensenar/[id]', params: { id } })}
    />
  );
}
