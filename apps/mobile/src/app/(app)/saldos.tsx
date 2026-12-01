import { router } from 'expo-router';
import { BalanceScreen } from '@/features/couple';

export default function BalanceRoute() {
  return <BalanceScreen onBack={() => router.back()} />;
}
