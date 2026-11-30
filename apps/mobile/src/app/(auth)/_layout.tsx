import { Redirect, Stack } from 'expo-router';
import { useSession } from '@/features/auth';

/** Pantallas públicas: si ya hay sesión, se va directo a la app. */
export default function AuthLayout() {
  const session = useSession();
  if (session.status === 'loading') return null;
  if (session.status === 'signed-in') return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
