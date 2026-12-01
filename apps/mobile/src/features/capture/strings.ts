import type { TeachField } from './teach-selection';

export const teachFieldOptions: ReadonlyArray<{ value: TeachField; label: string }> = [
  { value: 'amount', label: 'Monto' },
  { value: 'merchant', label: 'Comercio' },
  { value: 'last4', label: 'Tarjeta' },
];

export const strings = {
  unrecognized: {
    teach: 'Enseñar formato',
    discard: 'No es un gasto',
    from: (source: string) => `De ${source}`,
    unknownSource: 'Aviso',
  },
  teach: {
    title: 'Enseñar formato',
    intro: 'Elige qué dato vas a marcar y toca las palabras del aviso. El monto es obligatorio.',
    fieldLabel: 'Dato a marcar',
    save: 'Aprender este formato',
    missingAmount: 'Marca el monto para continuar.',
    done: (count: number) =>
      count === 1
        ? 'Listo: 1 aviso pasó a tu bandeja.'
        : `Listo: ${count} avisos pasaron a tu bandeja.`,
    back: 'Volver a la bandeja',
    notFound: 'Este aviso ya no está pendiente.',
  },
  sources: {
    title: 'Fuentes y atajos',
    intro:
      'Conecta tus bancos una vez con Atajos de iPhone. Todo llega a tu bandeja y solo confirmas. Si un aviso no se entiende, nos enseñas su formato con un toque.',
    keyTitle: 'Clave de este iPhone',
    keyHint: 'Todas las automatizaciones usan la misma clave. Se muestra una sola vez.',
    deviceLabel: 'Nombre del dispositivo',
    devicePlaceholder: 'Ej. iPhone de David',
    create: 'Crear clave',
    tokenTitle: 'Tu clave (cópiala ahora)',
    header: 'Encabezado: Authorization = Bearer + tu clave',
    url: 'URL',
    body: 'Cuerpo (JSON)',
    devices: 'Dispositivos conectados',
    lastUsed: (when: string) => `Último uso: ${when}`,
    neverUsed: 'Aún no se ha usado',
    revoked: 'Revocada',
    revoke: 'Revocar',
    learned: 'Formatos aprendidos',
    learnedEmpty: 'Todavía no nos has enseñado formatos.',
    forget: 'Olvidar',
  },
  guide: {
    step: (stage: number, title: string) => `Paso ${stage} · ${title}`,
    check: (text: string) => `✓ Debes ver: ${text}`,
    copyUrl: 'Copiar URL',
    copyPrompt: 'Copiar texto',
    copyScript: 'Copiar script',
    scriptTitle: 'Script para Google Apps Script',
    copied: '¡Copiado!',
    fields: 'Campos del JSON (escríbelos tal cual)',
    header: (key: string, value: string) => `Encabezado: ${key} = ${value}`,
    aiTitle: 'Hazlo con Apple Intelligence (más rápido)',
    aiBody:
      'Cuando salga «¿Qué quieres que haga tu atajo?», pega este texto. Después, en Encabezados, cambia TU_CLAVE por tu clave y revisa que los campos queden como en la tabla.',
    troubles: 'Si te pasa esto…',
  },
} as const;
