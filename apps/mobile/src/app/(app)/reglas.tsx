import { router } from 'expo-router';
import { RulesScreen } from '@/features/control';

export default function RulesRoute() {
  return <RulesScreen onBack={() => router.back()} />;
}
