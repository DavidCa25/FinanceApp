/** Parámetros con los que Supabase regresa de Google (en la búsqueda o en el `#`). */
export const readAuthCallbackParams = (): Readonly<Record<string, string>> => {
  const params = new URLSearchParams(window.location.search);
  new URLSearchParams(window.location.hash.replace(/^#/, '')).forEach((value, key) => {
    params.set(key, value);
  });
  return Object.fromEntries(params);
};

/** Quita el error de la barra de direcciones para que no reaparezca al recargar. */
export const clearAuthCallbackParams = (): void => {
  window.history.replaceState(null, '', window.location.pathname);
};
