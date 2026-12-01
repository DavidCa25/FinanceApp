/** Nativo: se asume conexión hasta que llegue la fase nativa (NetInfo). */
export const isOnline = (): boolean => true;

export const onConnectivityChange =
  (_listener: (online: boolean) => void): (() => void) =>
  () =>
    undefined;

/** Avisa cuando vuelve el internet. En nativo llega con la fase nativa (NetInfo). */
export const onBackOnline =
  (_listener: () => void): (() => void) =>
  () =>
    undefined;
