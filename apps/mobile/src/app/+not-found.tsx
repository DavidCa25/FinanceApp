import { router } from 'expo-router';
import { NotFoundScreen } from '@/features/system';

export default function NotFoundRoute() {
  return (
    <NotFoundScreen
      onHome={() => router.replace('/')}
      {...(router.canGoBack() ? { onBack: () => router.back() } : {})}
    />
  );
}
