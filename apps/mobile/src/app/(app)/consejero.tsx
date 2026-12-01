import { router } from 'expo-router';
import { AdvisorScreen } from '@/features/advisor';

export default function AdvisorRoute() {
  return (
    <AdvisorScreen
      onBack={() => router.back()}
      onOpenLibrary={() => router.push('/biblioteca')}
      onOpenWidget={() => router.push('/widget')}
    />
  );
}
