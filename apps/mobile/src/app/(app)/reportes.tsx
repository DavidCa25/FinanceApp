import { router } from 'expo-router';
import { ReportsScreen } from '@/features/wealth';

export default function ReportsRoute() {
  return <ReportsScreen onBack={() => router.back()} />;
}
