import { router } from 'expo-router';
import { SourcesScreen } from '@/features/capture';

export default function SourcesRoute() {
  return <SourcesScreen onBack={() => router.back()} />;
}
