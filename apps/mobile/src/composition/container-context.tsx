import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext, useState } from 'react';
import { type AppContainer, createContainer } from './container';

const ContainerContext = createContext<AppContainer | null>(null);

const STALE_TIME_MS = 30_000;

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { staleTime: STALE_TIME_MS, retry: 1, refetchOnWindowFocus: true } },
  });

/** Provee los casos de uso (inyección de dependencias) y la caché de datos. */
export function ContainerProvider({
  children,
  container,
  queryClient,
}: {
  readonly children: ReactNode;
  readonly container?: AppContainer;
  readonly queryClient?: QueryClient;
}) {
  const [value] = useState(() => container ?? createContainer());
  const [client] = useState(() => queryClient ?? createQueryClient());
  return (
    <ContainerContext.Provider value={value}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </ContainerContext.Provider>
  );
}

/** Acceso a los casos de uso desde la presentación. */
export const useContainer = (): AppContainer => {
  const container = useContext(ContainerContext);
  if (!container) throw new Error('useContainer debe usarse dentro de <ContainerProvider>.');
  return container;
};
