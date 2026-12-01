import { router } from 'expo-router';
import { LoansScreen } from '@/features/couple';

export default function LoansRoute() {
  return <LoansScreen onBack={() => router.back()} />;
}
