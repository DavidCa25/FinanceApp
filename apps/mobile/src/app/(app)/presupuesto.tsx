import { router } from 'expo-router';
import { BudgetScreen } from '@/features/planning';

export default function Route() {
  return <BudgetScreen onBack={() => router.back()} />;
}
