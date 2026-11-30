import { Redirect, Stack } from 'expo-router';
import { useSession } from '@/features/auth';
import { HouseholdSetupScreen, useHousehold } from '@/features/household';
import { QueryState } from '@/shared/components/query-state';

/** Pantallas privadas: sin sesión se manda al login; sin hogar, primero se crea o se une a uno. */
function HouseholdGate() {
  const household = useHousehold();
  return (
    <QueryState query={household}>
      {household.data ? (
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="registrar" options={{ presentation: 'modal' }} />
        </Stack>
      ) : (
        <HouseholdSetupScreen />
      )}
    </QueryState>
  );
}

export default function PrivateLayout() {
  const session = useSession();
  if (session.status === 'loading') return null;
  if (session.status === 'signed-out') return <Redirect href="/login" />;
  return <HouseholdGate />;
}
