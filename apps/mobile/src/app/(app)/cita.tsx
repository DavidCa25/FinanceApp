import { router } from 'expo-router';
import { MoneyDateScreen } from '@/features/wealth';

export default function MoneyDateRoute() {
  return <MoneyDateScreen onBack={() => router.back()} />;
}
