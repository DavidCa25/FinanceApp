import { router } from 'expo-router';
import { InstallmentsScreen } from '@/features/control';

export default function InstallmentsRoute() {
  return <InstallmentsScreen onBack={() => router.back()} />;
}
