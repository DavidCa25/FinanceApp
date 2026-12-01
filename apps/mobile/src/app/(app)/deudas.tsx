import { router } from 'expo-router';
import { DebtsScreen } from '@/features/closing';

export default function DebtsRoute() {
  return <DebtsScreen onBack={() => router.back()} />;
}
