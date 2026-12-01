import type { PushSubscriptionInput } from '@nido/application';

/**
 * Avisos push del sistema. En nativo llegan con la fase nativa (expo-notifications);
 * mientras tanto, esta versión indica que no hay soporte.
 */
export interface PushClient {
  readonly isSupported: () => boolean;
  readonly currentEndpoint: () => Promise<string | null>;
  readonly subscribe: (publicKey: string) => Promise<PushSubscriptionInput>;
  readonly unsubscribe: () => Promise<string | null>;
}

const unsupported = (): never => {
  throw new Error('Los avisos push llegan con la app nativa.');
};

export const pushClient: PushClient = {
  isSupported: () => false,
  currentEndpoint: async () => null,
  subscribe: async () => unsupported(),
  unsubscribe: async () => null,
};
