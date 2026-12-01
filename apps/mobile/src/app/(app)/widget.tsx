import { router } from 'expo-router';
import { WidgetScreen } from '@/features/advisor';

export default function WidgetRoute() {
  return <WidgetScreen onBack={() => router.back()} />;
}
