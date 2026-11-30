import { router, Tabs } from 'expo-router';
import { FloatingTabBar, type TabItem } from '@/shared/navigation/floating-tab-bar';

const TABS: readonly TabItem[] = [
  { routeName: 'index', label: 'Inicio', icon: 'home' },
  { routeName: 'bandeja', label: 'Bandeja', icon: 'inbox' },
  { routeName: 'metas', label: 'Metas', icon: 'goal' },
  { routeName: 'mas', label: 'Más', icon: 'more' },
];

/** Expo Router solo muestra las pestañas declaradas explícitamente. */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={({ state, navigateToTab }) => (
        <FloatingTabBar
          tabs={TABS}
          activeRouteName={state.routes[state.index]?.name ?? 'index'}
          onSelect={(routeName) => {
            const route = state.routes.find((candidate) => candidate.name === routeName);
            if (route) navigateToTab(route.key);
          }}
          onPrimaryAction={() => router.push('/registrar')}
          primaryActionLabel="Registrar gasto"
        />
      )}
    >
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.routeName} name={tab.routeName} options={{ title: tab.label }} />
      ))}
    </Tabs>
  );
}
