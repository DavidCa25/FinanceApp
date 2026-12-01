import { Redirect, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSession } from '@/features/auth';
import { useHousehold } from '@/features/household';
import { OfflineBanner } from '@/features/system';
import { useOfflineSync } from '@/features/transactions';

export { RouteErrorBoundary as ErrorBoundary } from '@/features/system';

/** Pantallas que solo tienen sentido cuando ya existe un hogar. */
const HOUSEHOLD_SCREENS = [
  'movimientos/index',
  'movimientos/[id]',
  'tarjetas/index',
  'tarjetas/nueva',
  'tarjetas/[id]',
  'metas/nueva',
  'metas/[id]',
  'metas/editar/[id]',
  'ingresos',
  'presupuesto',
  'pareja',
  'ajustes',
  'fuentes',
  'ensenar/[id]',
  'avisos',
  'reglas',
  'msi',
  'suscripciones',
  'cumpleanos',
  'calendario',
  'consejero',
  'biblioteca',
  'widget',
  'saldos',
  'prestamos',
  'gastos-anuales',
  'aguinaldo',
  'patrimonio',
  'reportes',
  'deducibles',
  'cita',
  'proyectos/index',
  'proyectos/[id]',
  'categorias',
  'deudas',
] as const;

/**
 * Zona privada. Sin hogar solo existe la pantalla de configuración; con hogar,
 * todo lo demás. Los guardias del navegador redirigen solos al cambiar el estado.
 */
export default function PrivateLayout() {
  const session = useSession();
  const household = useHousehold();
  useOfflineSync();

  if (session.status === 'loading') return null;
  if (session.status === 'signed-out') return <Redirect href="/login" />;
  if (household.isPending) return null;

  // Sin señal no sabemos si hay hogar: se asume que sí, para poder registrar sin internet.
  const hasHousehold = household.isError || Boolean(household.data);

  return (
    <View style={styles.fill}>
      <OfflineBanner />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={hasHousehold}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="registrar" options={{ presentation: 'modal' }} />
          {HOUSEHOLD_SCREENS.map((name) => (
            <Stack.Screen key={name} name={name} />
          ))}
        </Stack.Protected>
        <Stack.Protected guard={!hasHousehold}>
          <Stack.Screen name="hogar" />
        </Stack.Protected>
      </Stack>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
