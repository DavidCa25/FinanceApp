/** Textos de las pantallas del sistema: no encontrado, error inesperado y sin conexión. */
export const strings = {
  notFound: {
    title: 'Esta pantalla no existe',
    body: 'El enlace está incompleto o ya no existe. Tus datos están bien.',
    home: 'Ir al inicio',
    back: 'Regresar',
  },
  crash: {
    title: 'Algo se rompió',
    body: 'No perdiste nada: lo que ya guardaste sigue ahí. Intenta de nuevo y, si se repite, avísanos con el dato de abajo.',
    retry: 'Intentar de nuevo',
    home: 'Ir al inicio',
    detail: (message: string) => `Detalle: ${message}`,
  },
  offline: {
    banner: 'Sin conexión. Puedes registrar gastos; se suben solos al volver la señal.',
  },
} as const;
