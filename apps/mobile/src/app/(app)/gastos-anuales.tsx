import { router } from 'expo-router';
import { AnnualScreen } from '@/features/wealth';

export default function AnnualRoute() {
  return <AnnualScreen onBack={() => router.back()} />;
}
