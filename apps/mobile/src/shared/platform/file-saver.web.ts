/** Descarga un archivo de texto desde la PWA (en iPhone abre «Guardar en Archivos»). */
export const saveTextFile = async (name: string, content: string): Promise<boolean> => {
  const blob = new Blob([`﻿${content}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
  return true;
};
