import { router } from 'expo-router';
import { QuickEntryScreen } from '@/features/transactions';

export default function QuickEntryRoute() {
  return <QuickEntryScreen onDone={() => router.back()} />;
}
