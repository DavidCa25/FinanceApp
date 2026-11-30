import { router } from 'expo-router';
import { AccountFormScreen } from '@/features/accounts';

export default function NewAccountRoute() {
  return <AccountFormScreen onDone={() => router.back()} />;
}
