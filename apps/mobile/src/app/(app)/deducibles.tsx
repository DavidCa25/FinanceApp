import { router } from 'expo-router';
import { DeductiblesScreen } from '@/features/wealth';

export default function DeductiblesRoute() {
  return <DeductiblesScreen onBack={() => router.back()} />;
}
