import { router } from 'expo-router';
import { IncomeScreen } from '@/features/planning';

export default function Route() {
  return <IncomeScreen onBack={() => router.back()} />;
}
