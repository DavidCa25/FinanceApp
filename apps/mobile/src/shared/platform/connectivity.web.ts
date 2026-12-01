/** Avisa cuando el navegador recupera la conexión. */
export const onBackOnline = (listener: () => void): (() => void) => {
  window.addEventListener('online', listener);
  return () => window.removeEventListener('online', listener);
};
