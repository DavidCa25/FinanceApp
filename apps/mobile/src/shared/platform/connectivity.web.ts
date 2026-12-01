/** Si el navegador cree que hay internet. */
export const isOnline = (): boolean => navigator.onLine;

/** Avisa cada vez que se pierde o se recupera la conexión. */
export const onConnectivityChange = (listener: (online: boolean) => void): (() => void) => {
  const goOnline = () => listener(true);
  const goOffline = () => listener(false);
  window.addEventListener('online', goOnline);
  window.addEventListener('offline', goOffline);
  return () => {
    window.removeEventListener('online', goOnline);
    window.removeEventListener('offline', goOffline);
  };
};

/** Avisa cuando el navegador recupera la conexión. */
export const onBackOnline = (listener: () => void): (() => void) =>
  onConnectivityChange((online) => {
    if (online) listener();
  });
