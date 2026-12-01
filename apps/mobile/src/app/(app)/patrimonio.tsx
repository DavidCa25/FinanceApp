import { router } from 'expo-router';
import { NetWorthScreen } from '@/features/wealth';

export default function NetWorthRoute() {
  return <NetWorthScreen onBack={() => router.back()} />;
}
