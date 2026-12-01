import { router } from 'expo-router';
import { SubscriptionsScreen } from '@/features/control';

export default function SubscriptionsRoute() {
  return <SubscriptionsScreen onBack={() => router.back()} />;
}
