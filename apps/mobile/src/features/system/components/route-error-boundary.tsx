import type { ErrorBoundaryProps } from 'expo-router';
import { router } from 'expo-router';
import { CrashScreen } from '../screens/crash-screen';

/** Error inesperado en cualquier pantalla: se muestra la pantalla de error en lugar de blanco. */
export function RouteErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <CrashScreen
      error={error}
      onRetry={() => void retry()}
      onHome={() => {
        router.replace('/');
        void retry();
      }}
    />
  );
}
