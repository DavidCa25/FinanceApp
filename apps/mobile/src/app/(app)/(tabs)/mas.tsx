import { router } from 'expo-router';
import { type MoreDestination, MoreScreen } from '@/features/settings';

const ROUTES: Record<MoreDestination, string> = {
  accounts: '/tarjetas',
  movements: '/movimientos',
  incomes: '/ingresos',
  installments: '/msi',
  subscriptions: '/suscripciones',
  budget: '/presupuesto',
  goals: '/metas',
  birthdays: '/cumpleanos',
  alerts: '/avisos',
  rules: '/reglas',
  partner: '/pareja',
  sources: '/fuentes',
  calendar: '/calendario',
  settings: '/ajustes',
  advisor: '/consejero',
  library: '/biblioteca',
  balance: '/saldos',
  loans: '/prestamos',
  annual: '/gastos-anuales',
  aguinaldo: '/aguinaldo',
  netWorth: '/patrimonio',
  reports: '/reportes',
  deductibles: '/deducibles',
  moneyDate: '/cita',
  projects: '/proyectos',
  categories: '/categorias',
  debts: '/deudas',
};

export default function MoreRoute() {
  return <MoreScreen onNavigate={(destination) => router.push(ROUTES[destination] as never)} />;
}
