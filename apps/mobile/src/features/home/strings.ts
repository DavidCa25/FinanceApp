export const strings = {
  greeting: (name: string) => `Hola, ${name}`,
  ready: {
    label: 'Fase 0',
    title: 'Ya entraste a Nido',
    body: 'La base está lista: inicio de sesión, tema claro y oscuro y componentes. Lo siguiente es tu bandeja de gastos.',
  },
  appearance: 'Apariencia',
  signOut: 'Cerrar sesión',
} as const;
