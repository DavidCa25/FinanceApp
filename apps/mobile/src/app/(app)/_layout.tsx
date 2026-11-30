import { Redirect, Stack } from 'expo-router';
import { useSession } from '@/features/auth';

/** Pantallas privadas: sin sesión se manda al login. */
export default function PrivateLayout() {
  const session = useSession();
  if (session.status === 'loading') return null;
  if (session.status === 'signed-out') return <Redirect href="/login" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
