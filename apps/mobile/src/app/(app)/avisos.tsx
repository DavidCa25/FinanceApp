import { router } from 'expo-router';
import { AlertsScreen } from '@/features/control';

export default function AlertsRoute() {
  return <AlertsScreen onBack={() => router.back()} onOpenRules={() => router.push('/reglas')} />;
}
