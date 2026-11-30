import { router } from 'expo-router';
import { type MoreDestination, MoreScreen } from '@/features/settings';

const ROUTES: Record<MoreDestination, string> = {
  accounts: '/tarjetas',
  movements: '/movimientos',
  incomes: '/ingresos',
  budget: '/presupuesto',
  goals: '/metas',
  partner: '/pareja',
  shortcuts: '/atajo',
  settings: '/ajustes',
};

export default function MoreRoute() {
  return <MoreScreen onNavigate={(destination) => router.push(ROUTES[destination] as never)} />;
}
