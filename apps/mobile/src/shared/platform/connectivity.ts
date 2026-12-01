/** Avisa cuando vuelve el internet. En nativo llega con la fase nativa (NetInfo). */
export const onBackOnline =
  (_listener: () => void): (() => void) =>
  () =>
    undefined;
