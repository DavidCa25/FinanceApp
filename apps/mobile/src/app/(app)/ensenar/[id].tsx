import { router, useLocalSearchParams } from 'expo-router';
import { TeachFormatScreen } from '@/features/capture';

export default function TeachFormatRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TeachFormatScreen eventId={id ?? ''} onDone={() => router.back()} />;
}
