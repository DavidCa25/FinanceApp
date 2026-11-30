import { router } from 'expo-router';
import { ShortcutsScreen } from '@/features/settings';

export default function Route() {
  return <ShortcutsScreen onBack={() => router.back()} />;
}
