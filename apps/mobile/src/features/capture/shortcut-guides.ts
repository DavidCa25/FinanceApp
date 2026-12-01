/**
 * Guías para conectar cada fuente con la app Atajos del iPhone (sin apps de pago, sin Mac).
 * Escritas para seguirse sin perderse: una acción por paso, qué debes ver al terminar cada
 * etapa y qué hacer con los tropiezos reales que encontramos en iOS 26.
 */

/** Una etapa de la guía: pocos pasos y lo que debes ver al terminar. */
export interface GuideStage {
  readonly title: string;
  readonly steps: readonly string[];
  /** «Debes ver…»: cómo saber que la etapa quedó bien antes de seguir. */
  readonly check?: string;
}

/** Un campo del cuerpo JSON y de dónde sale su valor en Atajos. */
export interface GuideField {
  readonly key: string;
  readonly value: string;
}

/** Un tropiezo conocido y cómo salir de él. */
export interface GuideTrouble {
  readonly problem: string;
  readonly fix: string;
}

export interface SourceGuide {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly path: string;
  readonly stages: readonly GuideStage[];
  readonly fields: readonly GuideField[];
  readonly troubles?: readonly GuideTrouble[];
  /** Texto para pegar en «¿Qué quieres que haga tu atajo?» (Apple Intelligence). */
  readonly aiPrompt?: (url: string) => string;
}

/** Valor del encabezado: se escribe tal cual, con un espacio entre Bearer y la clave. */
export const AUTHORIZATION_HEADER = { key: 'Authorization', value: 'Bearer nido_…' } as const;

/** Pasos iguales en todas las guías: preparar clave y URL. */
const BEFORE_YOU_START: GuideStage = {
  title: 'Antes de empezar',
  steps: [
    'Crea tu clave arriba, en «Clave de este iPhone», y pégala en Notas. Solo se muestra una vez.',
    'Toca «Copiar URL» en esta guía y pégala también en Notas.',
  ],
  check: 'Tienes en Notas tu clave (empieza con nido_) y la URL.',
};

/** Pasos iguales para mandar los datos a Nido con «Obtener contenido de URL». */
const sendToNido = (extra: readonly string[] = []): GuideStage => ({
  title: 'Mandar los datos a Nido',
  steps: [
    'En «Buscar» (abajo) escribe «Obtener contenido de URL» y tócala.',
    'Toca la palabra azul «URL» y pega la URL de Nido.',
    'Toca la flechita › de esa acción para ver más opciones.',
    'Método: cambia a POST.',
    'Encabezados › Agregar nuevo encabezado. Clave: Authorization. Valor: Bearer, un espacio y tu clave.',
    'Solicitar cuerpo: elige JSON. Agrega cada campo de la tabla con «Agregar nuevo campo › Texto».',
    'Para el valor: toca el campo, elige la variable que aparece arriba del teclado y luego toca el globito azul para escoger el dato exacto (ver tabla).',
    ...extra,
  ],
  check:
    'Cada campo muestra un globito azul con el dato (por ejemplo «Cantidad»), no «Entrada de atajo».',
});

/** Tropiezos que aplican a cualquier automatización. */
export const COMMON_TROUBLES: readonly GuideTrouble[] = [
  {
    problem: 'Me sale «¿Qué quieres que haga tu atajo?» con un cuadro para escribir.',
    fix: 'Es Apple Intelligence. No escribas nada: toca «Editar» (arriba a la derecha) para abrir el editor normal. O usa el texto de «Hazlo con Apple Intelligence» si la guía lo trae.',
  },
  {
    problem: 'Estoy en «Todos los atajos» y dice «No hay atajos».',
    fix: 'Esa es la lista de atajos normales, que solo corren si los tocas. Regresa con ‹ y entra a «Automatización».',
  },
  {
    problem: 'Al elegir la variable solo veo Tamaño, Extensión, Nombre…',
    fix: 'iOS la está tratando como texto. En «Tipo» cambia «Texto» por el tipo correcto (Transacción, Ubicación…) y ahí aparecen los datos.',
  },
  {
    problem: 'Ya no me pregunta «¿Qué quieres que haga tu atajo?».',
    fix: 'Solo pregunta la primera vez. El botón redondo de arriba a la derecha lo vuelve a abrir; o agrega las acciones a mano con «Buscar».',
  },
  {
    problem: 'No llega nada a Nido.',
    fix: 'Revisa: método POST, encabezado «Authorization» escrito igual y valor «Bearer» + espacio + clave completa. Que la clave no esté revocada (abajo, en Dispositivos conectados).',
  },
];

const APPLE_PAY_PROMPT = (url: string) =>
  [
    'Agrega estas acciones debajo del disparador.',
    'Primero "Obtener ubicación actual".',
    `Después "Obtener contenido de URL" con la URL ${url} y método POST.`,
    'Agrega un encabezado con clave "Authorization" y valor "Bearer TU_CLAVE".',
    'El cuerpo de la solicitud debe ser JSON con estos campos de tipo texto:',
    '"amount" con la Cantidad de la transacción de la entrada del atajo;',
    '"merchant" con el Comercio de la transacción de la entrada del atajo;',
    '"card" con la Tarjeta de la transacción de la entrada del atajo;',
    '"latitude" con la Latitud de la ubicación actual;',
    '"longitude" con la Longitud de la ubicación actual;',
    '"locationLabel" con la Ciudad de la ubicación actual.',
    'No agregues ninguna otra acción, no muestres resultados ni notificaciones.',
  ].join(' ');

export const SOURCE_GUIDES: readonly SourceGuide[] = [
  {
    id: 'apple-pay',
    title: 'Apple Pay',
    summary:
      'Cada pago con Apple Pay llega solo a tu bandeja, con la tarjeta y el lugar. Se configura una vez (unos 10 minutos).',
    path: '/ingest/apple-pay',
    stages: [
      BEFORE_YOU_START,
      {
        title: 'Crear la automatización (no un atajo)',
        steps: [
          'Abre Atajos y entra a «Automatización». Ojo: «Todos los atajos» no sirve, esos solo corren si los tocas.',
          'Toca + y baja hasta «Transacción» (el ícono de Wallet).',
          'Elige tus tarjetas. Puedes elegir varias en una sola automatización.',
          'Marca «Ejecutar de inmediato» y toca «Siguiente».',
          'Si sale «¿Qué quieres que haga tu atajo?»: no escribas, toca «Editar» (arriba a la derecha).',
        ],
        check: 'Ves «Cuando se use [tus tarjetas]» y abajo un buscador.',
      },
      {
        title: 'Pedir la ubicación',
        steps: ['En «Buscar» escribe «Obtener ubicación actual» y tócala.'],
        check:
          'Quedó justo debajo de «Cuando se use…». Si quedó más abajo, arrástrala hacia arriba.',
      },
      sendToNido(),
      {
        title: 'Guardar y probar',
        steps: [
          'Toca ‹ para guardar.',
          'Paga algo pequeño con Apple Pay.',
          'Si pide permiso de ubicación: «Permitir al usar la app».',
        ],
        check: 'En unos segundos aparece en tu Bandeja, con la ciudad y el botón «Ver dónde fue».',
      },
    ],
    fields: [
      { key: 'amount', value: 'Entrada de atajo › Tipo: Transacción › Cantidad' },
      { key: 'merchant', value: 'Entrada de atajo › Tipo: Transacción › Comercio' },
      { key: 'card', value: 'Entrada de atajo › Tipo: Transacción › Tarjeta o pase (opcional)' },
      { key: 'latitude', value: 'Ubicación actual › Latitud' },
      { key: 'longitude', value: 'Ubicación actual › Longitud (la clave lleva «e» al final)' },
      { key: 'locationLabel', value: 'Ubicación actual › Ciudad' },
    ],
    troubles: [
      {
        problem: 'El pago llegó sin ubicación.',
        fix: 'Revisa que las claves digan exactamente latitude y longitude (con «e»). Si están bien: Ajustes › Privacidad y seguridad › Localización › Atajos › «Siempre» y activa «Ubicación exacta».',
      },
      {
        problem: 'Llegó sin monto o sin comercio.',
        fix: 'Ese campo tiene «Entrada de atajo» sin dato elegido. Toca el globito, cambia «Tipo» a Transacción y elige Cantidad o Comercio.',
      },
    ],
    aiPrompt: APPLE_PAY_PROMPT,
  },
  {
    id: 'notification',
    title: 'Notificaciones de tu banco (iOS 26)',
    summary:
      'La fuente principal: cada aviso de compra de BBVA, Banamex, Stori, Plata, Rappi, Invex o PayPal.',
    path: '/ingest/notification',
    stages: [
      BEFORE_YOU_START,
      {
        title: 'Crear la automatización',
        steps: [
          'Atajos › «Automatización» › + › «Notificación».',
          'Elige la app de tu banco y marca «Ejecutar de inmediato». Toca «Siguiente».',
          'Si sale «¿Qué quieres que haga tu atajo?»: toca «Editar».',
        ],
        check: 'Ves el disparador con el nombre de la app del banco.',
      },
      sendToNido([
        'Repite la automatización para cada app de banco. Si un aviso no se entiende, aparece en la Bandeja para enseñarnos su formato.',
      ]),
    ],
    fields: [
      { key: 'app', value: 'Entrada de atajo › Nombre de la app' },
      { key: 'title', value: 'Entrada de atajo › Título' },
      { key: 'body', value: 'Entrada de atajo › Cuerpo' },
    ],
  },
  {
    id: 'screenshot',
    title: 'Captura de pantalla de movimientos',
    summary:
      'Respaldo: si se perdió un aviso, una captura de la lista de movimientos los recupera todos.',
    path: '/ingest/screenshot',
    stages: [
      BEFORE_YOU_START,
      {
        title: 'Crear la automatización',
        steps: [
          'Atajos › «Automatización» › + › «Captura de pantalla» (o un atajo en la hoja de Compartir).',
          'Buscar › «Extraer texto de la imagen» sobre la captura.',
        ],
      },
      sendToNido(['Los repetidos no se duplican: Nido reconoce los cargos que ya tiene.']),
    ],
    fields: [
      { key: 'app', value: 'Escribe el nombre del banco' },
      { key: 'text', value: 'Texto extraído de la imagen' },
    ],
  },
  {
    id: 'receipt',
    title: 'Ticket',
    summary: 'Toma foto del ticket y registra el total.',
    path: '/ingest/receipt',
    stages: [
      BEFORE_YOU_START,
      {
        title: 'Crear el atajo «Ticket a Nido»',
        steps: [
          'Este sí es un atajo normal: Atajos › «Todos los atajos» › +.',
          'Buscar › «Tomar foto» y luego «Extraer texto de la imagen».',
        ],
      },
      sendToNido(['Agrégalo a tu pantalla de inicio para tenerlo a un toque.']),
    ],
    fields: [{ key: 'text', value: 'Texto extraído de la imagen' }],
  },
  {
    id: 'statement',
    title: 'Estado de cuenta (PDF)',
    summary: 'Concilia el mes completo: lo que ya estaba no se repite.',
    path: '/ingest/statement',
    stages: [
      BEFORE_YOU_START,
      {
        title: 'Crear el atajo en la hoja de Compartir',
        steps: [
          'Atajos › «Todos los atajos» › +. En sus ajustes, actívalo en la hoja de Compartir para PDF.',
          'Buscar › «Obtener texto del PDF». La contraseña del PDF se queda en tu iPhone.',
        ],
      },
      sendToNido(),
    ],
    fields: [
      { key: 'app', value: 'Escribe el nombre del banco' },
      { key: 'text', value: 'Texto del PDF' },
    ],
  },
  {
    id: 'sms',
    title: 'SMS del banco',
    summary: 'Para bancos que aún mandan SMS (ej. Banamex 22621).',
    path: '/ingest/sms',
    stages: [
      BEFORE_YOU_START,
      {
        title: 'Crear la automatización',
        steps: [
          'Atajos › «Automatización» › + › «Mensaje».',
          'Que contenga «compra» o «cargo». Marca «Ejecutar de inmediato».',
        ],
      },
      sendToNido(),
    ],
    fields: [
      { key: 'sender', value: 'Entrada de atajo › Remitente' },
      { key: 'message', value: 'Entrada de atajo › Contenido' },
    ],
  },
  {
    id: 'email',
    title: 'Correo (PayPal, Stori…)',
    summary: 'Con Google Apps Script, gratis: los correos con la etiqueta «Nido» se envían solos.',
    path: '/ingest/email',
    stages: [
      BEFORE_YOU_START,
      {
        title: 'Configurar Gmail',
        steps: [
          'En Gmail crea un filtro que ponga la etiqueta «Nido» a los correos de compra.',
          'En script.google.com pega el script del README («Correo a Nido») con tu URL y clave.',
          'Programa el disparador cada 15 minutos.',
        ],
      },
    ],
    fields: [
      { key: 'from', value: 'Remitente' },
      { key: 'subject', value: 'Asunto' },
      { key: 'body', value: 'Texto del correo' },
    ],
  },
];
