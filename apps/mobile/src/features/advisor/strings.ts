import type { TipFeedback } from '@nido/domain';

export const feedbackOptions: ReadonlyArray<{ value: TipFeedback; label: string }> = [
  { value: 'helpful', label: 'Me sirvió' },
  { value: 'will-try', label: 'Lo voy a intentar' },
  { value: 'already-do', label: 'Ya lo hago' },
  { value: 'not-relevant', label: 'No aplica' },
];

export const feedbackThanks: Readonly<Record<TipFeedback, string>> = {
  helpful: 'Anotado: te mostraremos más de este tema.',
  'will-try': 'Anotado. Medimos cómo va ese número y te contamos si funciona.',
  'already-do': '¡Bien! No te lo volveremos a sugerir.',
  'not-relevant': 'Entendido: te mostraremos menos de este tema.',
};

export const strings = {
  tip: {
    label: 'Consejo del día',
    insight: 'De tus números',
    lesson: 'De los libros',
    doThis: 'Hoy:',
    source: (source: string) => `Fuente: ${source}`,
    open: 'Ver consejero',
  },
  advisor: {
    title: 'Consejero',
    intro:
      'Aprende de sus movimientos y de lo que responden a cada consejo. No da consejos por dar: todo sale de sus números o de una idea probada.',
    health: 'Su salud financiera',
    savingsRate: 'Tasa de ahorro',
    emergency: 'Fondo de emergencia',
    emergencyMonths: (months: number) => `${months} meses`,
    noBalances: 'Registra el saldo de tus cuentas',
    freedom: 'Libertad financiera',
    freedomTarget: (amount: string) => `Su número: ${amount}`,
    freedomYears: (years: number) => `${years} años al ritmo actual`,
    freedomFaster: (years: number) => `${years} años ahorrando 5 puntos más`,
    freedomUnknown: 'Necesitamos unos meses de movimientos para calcularlo.',
    findings: 'Lo que vemos en sus números',
    noFindings: 'Todo en orden. Sigan así.',
    library: 'Biblioteca',
    widget: 'Widget de pantalla de inicio',
    notEnoughData: 'Sin datos',
  },
  library: {
    title: 'Biblioteca',
    intro:
      'Las ideas de los libros de finanzas personales que usa el consejero, en palabras simples.',
    why: 'Por qué:',
    action: 'Qué hacer:',
  },
  widget: {
    title: 'Widget de pantalla de inicio',
    intro:
      'Mientras llega la app nativa, el widget se hace gratis con la app Scriptable: muestra cuánto pueden gastar hoy y el consejo del día.',
    steps: [
      'Instala Scriptable desde el App Store (gratis).',
      'Crea tu clave en Más › Fuentes y atajos (la misma de los atajos).',
      'En Scriptable toca + y pega el script de abajo; reemplaza TU_CLAVE por tu clave.',
      'En la pantalla de inicio mantén presionado › + › Scriptable › elige el tamaño mediano.',
      'Mantén presionado el widget › Editar widget › Script: el que creaste.',
    ],
    shortcutTitle: 'Botones rápidos',
    shortcut:
      'Para registrar un gasto o tomar foto a un ticket desde la pantalla de inicio, agrega el widget de la app Atajos con tus atajos de Nido.',
    script: 'Script',
  },
} as const;
