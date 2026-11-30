import { router } from 'expo-router';
import { AccountsScreen } from '@/features/accounts';

export default function AccountsRoute() {
  return (
    <AccountsScreen
      onBack={() => router.back()}
      onAdd={() => router.push('/tarjetas/nueva')}
      onEdit={(id) => router.push({ pathname: '/tarjetas/[id]', params: { id } })}
    />
  );
}
