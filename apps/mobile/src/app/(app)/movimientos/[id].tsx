import { router, useLocalSearchParams } from 'expo-router';
import { TransactionDetailScreen } from '@/features/transactions';

export default function TransactionDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TransactionDetailScreen id={id} onDone={() => router.back()} />;
}
