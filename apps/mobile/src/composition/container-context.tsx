import { createContext, type ReactNode, useContext, useState } from 'react';
import { type AppContainer, createContainer } from './container';

const ContainerContext = createContext<AppContainer | null>(null);

export function ContainerProvider({ children }: { readonly children: ReactNode }) {
  const [container] = useState(createContainer);
  return <ContainerContext.Provider value={container}>{children}</ContainerContext.Provider>;
}

/** Acceso a los casos de uso desde la presentación (inyección de dependencias). */
export const useContainer = (): AppContainer => {
  const container = useContext(ContainerContext);
  if (!container) throw new Error('useContainer debe usarse dentro de <ContainerProvider>.');
  return container;
};
