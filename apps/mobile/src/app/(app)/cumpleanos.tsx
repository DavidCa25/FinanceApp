import { router } from 'expo-router';
import { BirthdaysScreen } from '@/features/control';

export default function BirthdaysRoute() {
  return <BirthdaysScreen onBack={() => router.back()} />;
}
