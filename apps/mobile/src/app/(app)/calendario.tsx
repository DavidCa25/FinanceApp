import { router } from 'expo-router';
import { CalendarScreen } from '@/features/control';

export default function CalendarRoute() {
  return <CalendarScreen onBack={() => router.back()} />;
}
