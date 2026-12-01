import { router } from 'expo-router';
import { AguinaldoScreen } from '@/features/wealth';

export default function AguinaldoRoute() {
  return <AguinaldoScreen onBack={() => router.back()} />;
}
