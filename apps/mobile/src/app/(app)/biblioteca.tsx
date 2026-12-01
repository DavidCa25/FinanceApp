import { router } from 'expo-router';
import { LibraryScreen } from '@/features/advisor';

export default function LibraryRoute() {
  return <LibraryScreen onBack={() => router.back()} />;
}
