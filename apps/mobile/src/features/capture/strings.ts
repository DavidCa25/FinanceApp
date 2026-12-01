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
} as const;

export interface SourceGuide {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly path: string;
  readonly body: string;
  readonly steps: readonly string[];
}

/** Cómo conectar cada fuente con Atajos (sin apps de pago, sin Mac). */
export const SOURCE_GUIDES: readonly SourceGuide[] = [
  {
    id: 'notification',
    title: 'Notificaciones de tu banco (iOS 26)',
    summary:
      'La fuente principal: cada aviso de compra de BBVA, Banamex, Stori, Plata, Rappi, Invex o PayPal.',
    path: '/ingest/notification',
    body: '{ "app": Nombre de la app, "title": Título, "body": Cuerpo }',
    steps: [
      'Atajos › Automatización › Nueva › «Notificación». Elige la app del banco.',
      'Activa «Ejecutar de inmediato».',
      'Acción «Obtener contenido de URL»: método POST, la URL de abajo y el encabezado Authorization.',
      'En el cuerpo manda app, title y body con los datos de la notificación.',
      'Repite para cada app de banco. Si un aviso no se entiende, aparecerá en la bandeja para enseñarlo.',
    ],
  },
  {
    id: 'apple-pay',
    title: 'Apple Pay',
    summary: 'Cada pago con Wallet, con tarjeta y ubicación.',
    path: '/ingest/apple-pay',
    body: '{ "amount": Importe, "merchant": Comerciante, "card": Tarjeta, "latitude": Latitud, "longitude": Longitud, "locationLabel": Calle }',
    steps: [
      'Atajos › Automatización › Nueva › «Transacción». Elige tus tarjetas y «Ejecutar de inmediato».',
      'Antes de mandar: «Obtener ubicación actual» y luego «Obtener detalles de ubicación» (Latitud, Longitud y Calle o Ciudad).',
      'Así cada pago guarda dónde fue y en el detalle aparece «Ver dónde fue» en Mapas.',
      'Acción «Obtener contenido de URL»: POST, la URL de abajo y el encabezado Authorization.',
    ],
  },
  {
    id: 'screenshot',
    title: 'Captura de pantalla de movimientos',
    summary:
      'Respaldo: si se perdió un aviso, una captura de la lista de movimientos los recupera todos.',
    path: '/ingest/screenshot',
    body: '{ "app": Banco, "text": Texto de la imagen }',
    steps: [
      'Atajos › Automatización › Nueva › «Captura de pantalla» (o un atajo en la hoja de Compartir).',
      'Acción «Extraer texto de la imagen» sobre la captura.',
      'Acción «Obtener contenido de URL» con text = el texto extraído.',
      'Los repetidos no se duplican: Nido reconoce los cargos que ya tiene.',
    ],
  },
  {
    id: 'receipt',
    title: 'Ticket',
    summary: 'Toma foto del ticket y registra el total.',
    path: '/ingest/receipt',
    body: '{ "text": Texto de la foto }',
    steps: [
      'Crea un atajo «Ticket a Nido»: «Tomar foto» › «Extraer texto de la imagen».',
      '«Obtener contenido de URL» con text = el texto. Agrégalo a la pantalla de inicio.',
    ],
  },
  {
    id: 'statement',
    title: 'Estado de cuenta (PDF)',
    summary: 'Concilia el mes completo: lo que ya estaba no se repite.',
    path: '/ingest/statement',
    body: '{ "app": Banco, "text": Texto del PDF }',
    steps: [
      'Atajo en la hoja de Compartir que acepte PDF: «Obtener texto del PDF».',
      '«Obtener contenido de URL» con text = el texto. La contraseña del PDF se queda en tu iPhone.',
    ],
  },
  {
    id: 'sms',
    title: 'SMS del banco',
    summary: 'Para bancos que aún mandan SMS (ej. Banamex 22621).',
    path: '/ingest/sms',
    body: '{ "sender": Remitente, "message": Mensaje }',
    steps: [
      'Atajos › Automatización › «Mensaje» que contenga «compra» o «cargo». Ejecutar de inmediato.',
      '«Obtener contenido de URL» con sender y message.',
    ],
  },
  {
    id: 'email',
    title: 'Correo (PayPal, Stori…)',
    summary: 'Con Google Apps Script, gratis: los correos con la etiqueta «Nido» se envían solos.',
    path: '/ingest/email',
    body: '{ "from": Remitente, "subject": Asunto, "body": Texto }',
    steps: [
      'En Gmail crea un filtro que ponga la etiqueta «Nido» a los correos de compra.',
      'En script.google.com pega el script del README («Correo a Nido») con tu URL y clave.',
      'Programa el disparador cada 15 minutos.',
    ],
  },
];
