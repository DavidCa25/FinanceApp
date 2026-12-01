/** Copia texto al portapapeles del navegador; `false` si el navegador no lo permite. */
export const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

export const canCopy = (): boolean =>
  typeof navigator !== 'undefined' && Boolean(navigator.clipboard);
