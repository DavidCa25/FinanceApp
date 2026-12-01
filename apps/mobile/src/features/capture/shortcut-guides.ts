/**
 * Guías para conectar cada fuente con Nido (app Atajos del iPhone o Google Apps Script),
 * sin apps de pago y sin Mac. Escritas para seguirse sin perderse: una acción por paso,
 * qué debes ver al terminar cada etapa y qué hacer con los tropiezos reales de iOS 26.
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
  readonly troubles: readonly GuideTrouble[];
  /** Texto para pegar en «¿Qué quieres que haga tu atajo?» (Apple Intelligence). */
  readonly aiPrompt?: (url: string) => string;
  /** Código listo para pegar (ej. Google Apps Script), ya con la URL de Nido. */
  readonly script?: (url: string) => string;
}

/** Valor del encabezado: se escribe tal cual, con un espacio entre Bearer y la clave. */
export const AUTHORIZATION_HEADER = { key: 'Authorization', value: 'Bearer nido_…' } as const;

// ------------------------------------------------------------------ Piezas compartidas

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
    'Cada campo muestra un globito azul con el dato correcto (ver tabla), no solo «Entrada de atajo».',
});

/** Cómo abrir el editor cuando iOS 26 muestra el cuadro de Apple Intelligence. */
const SKIP_AI_BOX =
  'Si sale «¿Qué quieres que haga tu atajo?»: no escribas, toca «Editar» (arriba a la derecha).';

/** Para atajos normales (los que tú tocas o salen en Compartir), no automatizaciones. */
const newShortcut = (name: string): readonly string[] => [
  'Abre Atajos y entra a «Todos los atajos». Toca + (abajo).',
  SKIP_AI_BOX,
  `Toca el nombre de arriba («Nuevo atajo») › Renombrar y escribe «${name}».`,
];

const TROUBLE_AI_BOX: GuideTrouble = {
  problem: 'Me sale «¿Qué quieres que haga tu atajo?» con un cuadro para escribir.',
  fix: 'Es Apple Intelligence. No escribas nada: toca «Editar» (arriba a la derecha) para abrir el editor normal. O pega el texto de «Hazlo con Apple Intelligence» de esta guía.',
};
const TROUBLE_NO_AI_BOX: GuideTrouble = {
  problem: 'Ya no me pregunta «¿Qué quieres que haga tu atajo?».',
  fix: 'Solo pregunta la primera vez. El botón redondo de arriba a la derecha lo vuelve a abrir; o agrega las acciones a mano con «Buscar».',
};
const TROUBLE_WRONG_LIST: GuideTrouble = {
  problem: 'Estoy en «Todos los atajos» y dice «No hay atajos».',
  fix: 'Esa es la lista de atajos normales, que solo corren si los tocas. Para esta guía regresa con ‹ y entra a «Automatización».',
};
const typeTrouble = (types: string): GuideTrouble => ({
  problem: 'Al elegir la variable solo veo Tamaño, Extensión, Nombre…',
  fix: `iOS la está tratando como texto. Toca el globito, en «Tipo» cambia «Texto» por ${types} y ahí aparecen los datos.`,
});
const TROUBLE_NOTHING_ARRIVES: GuideTrouble = {
  problem: 'No llega nada a Nido.',
  fix: 'Revisa: método POST, encabezado «Authorization» escrito igual y valor «Bearer» + espacio + clave completa. Que la clave no esté revocada (abajo, en Dispositivos conectados).',
};
const TROUBLE_ASKS_TO_RUN: GuideTrouble = {
  problem: 'Me pregunta cada vez si quiero ejecutarlo.',
  fix: 'Abre la automatización y activa «Ejecutar de inmediato». Si existe, desactiva «Notificar al ejecutar».',
};

/** Arma el texto para Apple Intelligence a partir de las acciones previas y los campos. */
const promptFor =
  (before: readonly string[], fields: readonly string[]) =>
  (url: string): string =>
    [
      'Agrega estas acciones debajo del disparador.',
      ...before,
      `Después "Obtener contenido de URL" con la URL ${url} y método POST.`,
      'Agrega un encabezado con clave "Authorization" y valor "Bearer TU_CLAVE".',
      'El cuerpo de la solicitud debe ser JSON con estos campos de tipo texto:',
      `${fields.join('; ')}.`,
      'No agregues ninguna otra acción, no muestres resultados ni notificaciones.',
    ].join(' ');

const EMAIL_SCRIPT = (url: string) => `const NIDO_URL = '${url}';
const NIDO_KEY = 'nido_...'; // tu clave de Fuentes y atajos

function enviarANido() {
  const label = GmailApp.getUserLabelByName('Nido');
  const done = GmailApp.getUserLabelByName('Nido/enviado') || GmailApp.createLabel('Nido/enviado');
  for (const thread of label.getThreads(0, 20)) {
    for (const message of thread.getMessages()) {
      UrlFetchApp.fetch(NIDO_URL, {
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: 'Bearer ' + NIDO_KEY },
        payload: JSON.stringify({
          from: message.getFrom(),
          subject: message.getSubject(),
          body: message.getPlainBody(),
        }),
      });
    }
    thread.removeLabel(label).addLabel(done);
  }
}`;

// ------------------------------------------------------------------ Guías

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
          SKIP_AI_BOX,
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
      TROUBLE_AI_BOX,
      TROUBLE_WRONG_LIST,
      typeTrouble('«Transacción» (o «Ubicación» para latitud y longitud)'),
      {
        problem: 'El pago llegó sin ubicación.',
        fix: 'Revisa que las claves digan exactamente latitude y longitude (con «e»). Si están bien: Ajustes › Privacidad y seguridad › Localización › Atajos › «Siempre» y activa «Ubicación exacta».',
      },
      {
        problem: 'Llegó sin monto o sin comercio.',
        fix: 'Ese campo tiene «Entrada de atajo» sin dato elegido. Toca el globito, cambia «Tipo» a Transacción y elige Cantidad o Comercio.',
      },
      TROUBLE_NO_AI_BOX,
      TROUBLE_NOTHING_ARRIVES,
    ],
    aiPrompt: promptFor(
      ['Primero "Obtener ubicación actual".'],
      [
        '"amount" con la Cantidad de la transacción de la entrada del atajo',
        '"merchant" con el Comercio de la transacción de la entrada del atajo',
        '"card" con la Tarjeta de la transacción de la entrada del atajo',
        '"latitude" con la Latitud de la ubicación actual',
        '"longitude" con la Longitud de la ubicación actual',
        '"locationLabel" con la Ciudad de la ubicación actual',
      ],
    ),
  },
  {
    id: 'notification',
    title: 'Notificaciones de tu banco',
    summary:
      'La fuente principal: cada aviso de compra de BBVA, Banamex, Stori, Plata, Rappi, Invex o PayPal llega solo. Una automatización por app de banco (5 minutos cada una).',
    path: '/ingest/notification',
    stages: [
      BEFORE_YOU_START,
      {
        title: 'Crear la automatización (no un atajo)',
        steps: [
          'Abre Atajos y entra a «Automatización». Toca +.',
          'Baja hasta «Notificación» y elige la app de tu banco (ej. Plata).',
          'Marca «Ejecutar de inmediato» y toca «Siguiente».',
          SKIP_AI_BOX,
        ],
        check: 'Ves el disparador con el nombre de la app del banco y abajo un buscador.',
      },
      sendToNido(),
      {
        title: 'Guardar, probar y repetir',
        steps: [
          'Toca ‹ para guardar.',
          'Haz una compra pequeña con la tarjeta de ese banco y espera su notificación.',
          'Repite esta guía para cada app de banco que uses.',
        ],
        check:
          'La compra aparece en tu Bandeja. Si sale en «Avisos por enseñar», tócala y marca el monto y el comercio una vez: Nido aprende ese formato.',
      },
    ],
    fields: [
      { key: 'app', value: 'Entrada de atajo › Tipo: Notificación › App (opcional)' },
      { key: 'title', value: 'Entrada de atajo › Tipo: Notificación › Título' },
      { key: 'body', value: 'Entrada de atajo › Tipo: Notificación › Cuerpo (obligatorio)' },
    ],
    troubles: [
      TROUBLE_AI_BOX,
      TROUBLE_WRONG_LIST,
      typeTrouble('«Notificación»'),
      {
        problem: 'No veo «Notificación» en la lista de disparadores.',
        fix: 'Ese disparador necesita iOS 26. Mientras, usa la guía de «Captura de pantalla de movimientos» o la de SMS.',
      },
      {
        problem: 'Llega todo a «Avisos por enseñar».',
        fix: 'Es normal la primera vez con cada banco: enséñale el formato una vez y los siguientes avisos llegan solos.',
      },
      TROUBLE_ASKS_TO_RUN,
      TROUBLE_NO_AI_BOX,
      TROUBLE_NOTHING_ARRIVES,
    ],
    aiPrompt: promptFor(
      [],
      [
        '"app" con la App de la notificación de la entrada del atajo',
        '"title" con el Título de la notificación de la entrada del atajo',
        '"body" con el Cuerpo de la notificación de la entrada del atajo',
      ],
    ),
  },
  {
    id: 'sms',
    title: 'SMS del banco',
    summary:
      'Para bancos que aún mandan SMS (ej. Banamex 22621). Una automatización por palabra clave (5 minutos).',
    path: '/ingest/sms',
    stages: [
      BEFORE_YOU_START,
      {
        title: 'Crear la automatización (no un atajo)',
        steps: [
          'Abre Atajos y entra a «Automatización». Toca +.',
          'Baja hasta «Mensaje».',
          'En «El mensaje contiene» escribe compra. Si quieres, en «Remitente» elige el número del banco.',
          'Marca «Ejecutar de inmediato» y toca «Siguiente».',
          SKIP_AI_BOX,
        ],
        check: 'Ves «Cuando reciba un mensaje que contenga compra» y abajo un buscador.',
      },
      sendToNido(),
      {
        title: 'Guardar y repetir con «cargo»',
        steps: [
          'Toca ‹ para guardar.',
          'Crea otra automatización igual, pero con la palabra cargo (cada automatización acepta una sola palabra).',
        ],
        check: 'El siguiente SMS de compra aparece en tu Bandeja.',
      },
    ],
    fields: [
      { key: 'sender', value: 'Entrada de atajo › Tipo: Mensaje › Remitente (opcional)' },
      { key: 'message', value: 'Entrada de atajo › Tipo: Mensaje › Contenido (obligatorio)' },
    ],
    troubles: [
      TROUBLE_AI_BOX,
      TROUBLE_WRONG_LIST,
      typeTrouble('«Mensaje»'),
      {
        problem: 'Llegan dos veces las compras.',
        fix: 'No se duplican: si el mismo cargo llega por SMS y por notificación, Nido lo registra una vez (y si duda, pregunta «¿Duplicado?» en la Bandeja).',
      },
      TROUBLE_ASKS_TO_RUN,
      TROUBLE_NO_AI_BOX,
      TROUBLE_NOTHING_ARRIVES,
    ],
    aiPrompt: promptFor(
      [],
      [
        '"sender" con el Remitente del mensaje de la entrada del atajo',
        '"message" con el Contenido del mensaje de la entrada del atajo',
      ],
    ),
  },
  {
    id: 'screenshot',
    title: 'Captura de pantalla de movimientos',
    summary:
      'Respaldo: si se perdió un aviso, una captura de la lista de movimientos de tu banco los recupera todos. Es un atajo que eliges al compartir la captura (5 minutos).',
    path: '/ingest/screenshot',
    stages: [
      BEFORE_YOU_START,
      {
        title: 'Crear el atajo «Mandar a Nido»',
        steps: [
          ...newShortcut('Mandar a Nido'),
          'Toca ⓘ (abajo) y activa «Mostrar en la hoja para compartir». En los tipos, deja solo «Imágenes».',
        ],
        check: 'Arriba dice «Recibir Imágenes de Hoja para compartir».',
      },
      {
        title: 'Leer el texto de la captura',
        steps: ['En «Buscar» escribe «Extraer texto de la imagen» y tócala.'],
        check: 'Dice «Extraer texto de Entrada de atajo».',
      },
      sendToNido(),
      {
        title: 'Usarlo',
        steps: [
          'Abre la app de tu banco en la lista de movimientos y toma una captura.',
          'Toca la miniatura › Compartir (cuadro con flecha) › «Mandar a Nido».',
        ],
        check:
          'Los movimientos aparecen en tu Bandeja. Los que ya tenías no se repiten: Nido reconoce los cargos que ya conoce.',
      },
    ],
    fields: [
      { key: 'text', value: 'Texto extraído (de «Extraer texto de la imagen»)' },
      { key: 'app', value: 'Escribe el nombre del banco, ej. Plata (opcional)' },
    ],
    troubles: [
      TROUBLE_AI_BOX,
      {
        problem: 'No aparece «Mandar a Nido» al compartir.',
        fix: 'En el atajo toca ⓘ › activa «Mostrar en la hoja para compartir». En la hoja de Compartir baja hasta el final y toca «Editar acciones» para agregarlo a favoritos.',
      },
      {
        problem: 'Llegan movimientos raros o incompletos.',
        fix: 'Toma la captura solo de la lista de movimientos (sin menús ni anuncios). Lo que no se entienda queda en «Avisos por enseñar».',
      },
      TROUBLE_NOTHING_ARRIVES,
    ],
    aiPrompt: promptFor(
      ['Primero "Extraer texto de la imagen" de la entrada del atajo.'],
      ['"text" con el Texto extraído de la imagen'],
    ),
  },
  {
    id: 'receipt',
    title: 'Ticket',
    summary:
      'Tómale foto al ticket y se registra el total. Es un atajo en tu pantalla de inicio (5 minutos).',
    path: '/ingest/receipt',
    stages: [
      BEFORE_YOU_START,
      {
        title: 'Crear el atajo «Ticket a Nido»',
        steps: [
          ...newShortcut('Ticket a Nido'),
          'En «Buscar» escribe «Tomar foto» y tócala.',
          'En «Buscar» escribe «Extraer texto de la imagen» y tócala.',
        ],
        check: 'Ves «Tomar foto» y debajo «Extraer texto de Foto».',
      },
      sendToNido(),
      {
        title: 'Ponerlo a un toque',
        steps: [
          'Toca el nombre de arriba › «Agregar a pantalla de inicio».',
          'Pruébalo con un ticket: encuadra el total y que se lea bien.',
        ],
        check: 'El ticket aparece en tu Bandeja con el total. Ahí eliges la categoría y confirmas.',
      },
    ],
    fields: [{ key: 'text', value: 'Texto extraído (de «Extraer texto de la imagen»)' }],
    troubles: [
      TROUBLE_AI_BOX,
      {
        problem: 'Pide permiso para la cámara cada vez.',
        fix: 'Acepta «Permitir siempre» la primera vez; si no salió, Ajustes › Atajos › Cámara.',
      },
      {
        problem: 'El total salió mal.',
        fix: 'Corrígelo en el detalle del movimiento (Monto). Ayuda tomar la foto con buena luz y el ticket derecho.',
      },
      TROUBLE_NOTHING_ARRIVES,
    ],
    aiPrompt: promptFor(
      ['Primero "Tomar foto".', 'Luego "Extraer texto de la imagen" de la foto.'],
      ['"text" con el Texto extraído de la imagen'],
    ),
  },
  {
    id: 'statement',
    title: 'Estado de cuenta (PDF)',
    summary:
      'Concilia el mes completo: los cargos que ya estaban no se repiten y los MSI se agregan solos. Es un atajo que eliges al compartir el PDF (5 minutos).',
    path: '/ingest/statement',
    stages: [
      BEFORE_YOU_START,
      {
        title: 'Crear el atajo «Estado a Nido»',
        steps: [
          ...newShortcut('Estado a Nido'),
          'Toca ⓘ (abajo) y activa «Mostrar en la hoja para compartir». En los tipos, deja solo «PDF».',
        ],
        check: 'Arriba dice «Recibir PDF de Hoja para compartir».',
      },
      {
        title: 'Leer el texto del PDF',
        steps: ['En «Buscar» escribe «Obtener texto del PDF» y tócala.'],
        check: 'Dice «Obtener texto de Entrada de atajo».',
      },
      sendToNido(),
      {
        title: 'Usarlo',
        steps: [
          'Abre el estado de cuenta (Mail o Archivos) › Compartir › «Estado a Nido».',
          'El PDF y su contraseña se quedan en tu iPhone; a Nido solo llega el texto.',
        ],
        check:
          'Los cargos nuevos aparecen en tu Bandeja y las compras a meses en Más › Meses sin intereses.',
      },
    ],
    fields: [
      { key: 'text', value: 'Texto del PDF (de «Obtener texto del PDF»)' },
      { key: 'app', value: 'Escribe el nombre del banco, ej. BBVA (opcional)' },
    ],
    troubles: [
      TROUBLE_AI_BOX,
      {
        problem: 'Mi PDF tiene contraseña y no llega nada.',
        fix: 'Algunos PDF protegidos no dejan sacar el texto. Ábrelo, toma capturas de la tabla de movimientos y usa la guía «Captura de pantalla de movimientos».',
      },
      {
        problem: 'No aparece «Estado a Nido» al compartir.',
        fix: 'En el atajo toca ⓘ › activa «Mostrar en la hoja para compartir» con el tipo PDF.',
      },
      TROUBLE_NOTHING_ARRIVES,
    ],
    aiPrompt: promptFor(
      ['Primero "Obtener texto del PDF" de la entrada del atajo.'],
      ['"text" con el Texto del PDF'],
    ),
  },
  {
    id: 'email',
    title: 'Correo (PayPal, Stori…)',
    summary:
      'Los correos de compra se mandan solos con Google Apps Script (gratis). Se hace una vez desde una computadora (10 minutos).',
    path: '/ingest/email',
    stages: [
      BEFORE_YOU_START,
      {
        title: 'Etiquetar los correos en Gmail',
        steps: [
          'En Gmail (computadora), busca un correo de compra, por ejemplo de PayPal.',
          'Menú ⋮ › «Filtrar mensajes como este» › «Crear filtro».',
          'Marca «Aplicar la etiqueta» › Nueva etiqueta › Nido. Crea el filtro.',
          'Repite con cada remitente de compras (Stori, tu banco…).',
        ],
        check: 'Los correos de compra tienen la etiqueta «Nido».',
      },
      {
        title: 'Pegar el script',
        steps: [
          'Entra a script.google.com › «Nuevo proyecto».',
          'Borra lo que trae, toca «Copiar script» (al final de esta guía) y pégalo.',
          "Cambia nido_... por tu clave (deja las comillas '…').",
          'Guarda (ícono de disco).',
        ],
        check: 'Arriba dice «enviarANido» en la lista de funciones.',
      },
      {
        title: 'Que corra solo',
        steps: [
          'Toca ▷ «Ejecutar» una vez y acepta los permisos de Google (es tu propia cuenta).',
          'Menú izquierdo › Activadores (reloj) › «Añadir activador».',
          'Función: enviarANido. Tipo: basado en tiempo. Cada 15 minutos. Guarda.',
        ],
        check:
          'En unos minutos los correos con etiqueta «Nido» aparecen en tu Bandeja y cambian a la etiqueta «Nido/enviado».',
      },
    ],
    fields: [],
    troubles: [
      {
        problem: 'Google dice «Esta app no está verificada».',
        fix: 'Es tu propio script: toca «Configuración avanzada» › «Ir a (proyecto)» › Permitir.',
      },
      {
        problem: 'No llega nada.',
        fix: 'Revisa que la etiqueta se llame exactamente Nido y que la clave esté entre comillas. En «Ejecuciones» (menú izquierdo) se ve el error si lo hay.',
      },
    ],
    script: EMAIL_SCRIPT,
  },
];
