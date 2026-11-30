import { router } from 'expo-router';
import { SettingsScreen } from '@/features/settings';

export default function Route() {
  return <SettingsScreen onBack={() => router.back()} />;
}
