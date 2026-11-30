import { router } from 'expo-router';
import { PartnerScreen } from '@/features/household';

export default function Route() {
  return <PartnerScreen onBack={() => router.back()} />;
}
