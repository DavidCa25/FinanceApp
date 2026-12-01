# Nido

Finanzas en pareja, sin formularios. PWA hecha con Expo (React Native + web), Supabase y una arquitectura limpia por capas.

- Arquitectura: [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md)
- Reglas del proyecto: [`CLAUDE.md`](CLAUDE.md)

## Estructura

```
apps/mobile            App Expo (web/PWA hoy; iOS/Android después)
apps/api               API Hono que corre como Supabase Edge Function (atajos de Apple Pay)
packages/domain        Reglas de negocio puras (dinero, calendario de pagos…)
packages/application   Casos de uso y puertos (interfaces)
packages/infrastructure Adaptadores (Supabase…)
packages/ui            Design system: tokens, tema claro/oscuro, componentes
supabase/migrations    Esquema de base de datos y políticas RLS
supabase/tests         Pruebas de base de datos (pgTAP): RLS, invitaciones, privacidad
e2e                    Pruebas de punta a punta (Playwright) contra Supabase local
```

## Correr en tu computadora

Requisitos: Node 22 y pnpm 10 (`corepack enable`).

```bash
pnpm install
```

```bash
cp apps/mobile/.env.example apps/mobile/.env
```

Llena `apps/mobile/.env` con la URL y la llave publicable de Supabase, y luego:

```bash
pnpm web
```

## Verificaciones (las mismas que corre CI)

```bash
pnpm check
```

Incluye lint y formato (Biome), tipos, pruebas unitarias y de componentes (Vitest y Jest) y fronteras entre capas (dependency-cruiser).

### Pruebas con Supabase local (requiere Docker)

```bash
npx supabase start
```

Pruebas de base de datos (políticas RLS, invitaciones, privacidad entre la pareja):

```bash
npx supabase test db
```

Pruebas de integración de repositorios y de la API:

```bash
pnpm test:integration
```

Pruebas de punta a punta (construye la PWA y la API, y las prueba en Chromium con tamaño de iPhone):

```bash
npx playwright install chromium
```

```bash
pnpm test:e2e
```

CI corre todo esto en cada Pull Request.

## Configurar Supabase (una sola vez)

1. **Despliegue automático:** al fusionar en `main`, GitHub Actions aplica las migraciones pendientes y publica la Edge Function `api` (`.github/workflows/deploy-supabase.yml`). Solo necesita dos secretos en GitHub › Settings › Secrets and variables › Actions:
   - `SUPABASE_ACCESS_TOKEN`: Supabase › Account › Access Tokens › Generate new token.
   - `SUPABASE_DB_PASSWORD`: la contraseña de la base de datos del proyecto (Project Settings › Database).
   - **Migraciones ya aplicadas no se editan.** Supabase no vuelve a correr una migración que ya aplicó: cualquier cambio va en un archivo nuevo de `supabase/migrations/`. La CI lo revisa (`scripts/check-migrations.mjs`).
2. **Google:**
   1. En [Google Cloud Console](https://console.cloud.google.com/) crea un proyecto › APIs y servicios › Pantalla de consentimiento OAuth (tipo Externo, nombre «Nido»).
   2. Credenciales › Crear credenciales › ID de cliente de OAuth › Aplicación web.
   3. En «URI de redireccionamiento autorizados» agrega: `https://wdhewkenbcjpesfvdebz.supabase.co/auth/v1/callback`.
   4. Copia el ID y el secreto del cliente a Supabase › Authentication › Sign In / Providers › Google y actívalo.
3. **URLs permitidas:** en Supabase › Authentication › URL Configuration:
   - Site URL: la URL de Cloudflare (ej. `https://nido.<tu-subdominio>.workers.dev`).
   - Redirect URLs: esa misma URL, la de las vistas previas de los PR (`https://*-financeapp.<tu-subdominio>.workers.dev/**`) y `http://localhost:8081`.
   - Si al volver de Google Safari dice que no puede acceder al servidor, el Site URL sigue en `localhost`: Supabase regresa ahí cuando la dirección de la app no está en la lista.

## Publicar en Cloudflare (Workers, archivos estáticos)

Compute › Workers & Pages › Crear › Importar repositorio › `FinanceApp`. La configuración vive en `wrangler.jsonc`.

| Campo                    | Valor                                                                                                                                  |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Project name             | `financeapp`                                                                                                                           |
| Build command            | `pnpm build:web`                                                                                                                       |
| Deploy command           | `npx wrangler deploy`                                                                                                                  |
| Path (Advanced settings) | vacío (raíz del repo)                                                                                                                  |
| Variables de build       | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_SITE_URL` (la URL `*.workers.dev`), `NODE_VERSION=22` |

La rama de producción es `main`. Con «Preview builds» activado, cada rama recibe su propia URL para probar en el iPhone antes de fusionar.

## Instalar en el iPhone

Abre la URL en Safari › Compartir › **Agregar a pantalla de inicio**.

## Fuentes y atajos (captura automática)

Todo se conecta con la app **Atajos** del iPhone, sin Mac y sin costo. En Nido: Más › **Fuentes y atajos** › crea la clave de tu iPhone y sigue la guía de cada fuente (la URL y el cuerpo de cada una aparecen ahí).

| Fuente                             | Disparador de Atajos                                 | Ruta                   |
| ---------------------------------- | ---------------------------------------------------- | ---------------------- |
| Notificación del banco (iOS 26)    | «Notificación» de la app del banco                   | `/ingest/notification` |
| Apple Pay                          | «Transacción» (Wallet)                               | `/ingest/apple-pay`    |
| Captura de pantalla de movimientos | «Captura de pantalla» + «Extraer texto de la imagen» | `/ingest/screenshot`   |
| Ticket                             | Atajo «Tomar foto» + «Extraer texto de la imagen»    | `/ingest/receipt`      |
| Estado de cuenta (PDF)             | Hoja de Compartir + «Obtener texto del PDF»          | `/ingest/statement`    |
| SMS                                | «Mensaje» que contenga «compra» o «cargo»            | `/ingest/sms`          |
| Correo                             | Google Apps Script (abajo)                           | `/ingest/email`        |

Todas usan el encabezado `Authorization: Bearer <tu clave>`.

### Apple Pay, paso a paso (iOS 26)

1. **Clave y URL:** en Nido › Fuentes y atajos crea la clave y cópiala a Notas junto con la URL. La clave solo se muestra una vez.
2. **Automatización, no atajo:** abre Atajos › **Automatización** › + › **Transacción**. Elige tus tarjetas (pueden ser varias), marca **Ejecutar de inmediato** y toca **Siguiente**.
3. **Si sale «¿Qué quieres que haga tu atajo?»:** es Apple Intelligence. No escribas nada y toca **Editar**. Otra opción es pegar el texto que trae la guía de la app y luego cambiar `TU_CLAVE` por tu clave.
4. **Ubicación:** agrega **Obtener ubicación actual**.
5. **Envío a Nido:** agrega **Obtener contenido de URL** con la URL, método **POST**, el encabezado `Authorization` = `Bearer nido_…` y un cuerpo **JSON** con estos campos:

   | Campo           | De dónde sale                                                           |
   | --------------- | ----------------------------------------------------------------------- |
   | `amount`        | Entrada de atajo › Tipo **Transacción** › **Cantidad**                  |
   | `merchant`      | Entrada de atajo › Tipo **Transacción** › **Comercio**                  |
   | `card`          | Entrada de atajo › Tipo **Transacción** › **Tarjeta o pase** (opcional) |
   | `latitude`      | Ubicación actual › **Latitud**                                          |
   | `longitude`     | Ubicación actual › **Longitud**                                         |
   | `locationLabel` | Ubicación actual › **Ciudad**                                           |

6. **Prueba:** paga algo pequeño. Si pide permiso de ubicación, elige «Permitir al usar la app»; si el pago llega sin lugar, cámbialo a «Siempre».

Tropiezos conocidos:

- **«Todos los atajos» y «No hay atajos»:** estás en la lista de atajos normales. Regresa y entra a Automatización.
- **Solo ves Tamaño, Extensión, Nombre…:** cambia **Tipo** de «Texto» a «Transacción» o «Ubicación».
- **Llega sin ubicación:** la clave debe ser exactamente `longitude`, con «e» al final.

**El sistema aprende solo.** Si llega un aviso con un formato que no conocemos, aparece en la Bandeja en «Avisos por enseñar». Tocas el monto y el comercio una vez y Nido aprende ese formato para todo el hogar: los avisos parecidos que esperaban pasan a la bandeja y los siguientes llegan solos. Lo mismo con las categorías: si corriges una, el comercio queda aprendido.

**Sin duplicados.** Si el mismo cargo llega por Apple Pay y por la notificación (o la captura, o el estado de cuenta), se registra una sola vez. Si hay duda, la bandeja pregunta «¿Duplicado?».

### Correo a Nido (Google Apps Script)

1. En Gmail crea un filtro que ponga la etiqueta `Nido` a los correos de compra (PayPal, Stori…).
2. En [script.google.com](https://script.google.com) crea un proyecto y pega:

```js
const NIDO_URL = 'https://<tu-proyecto>.supabase.co/functions/v1/api/ingest/email';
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
}
```

3. Disparadores › Agregar › `enviarANido`, basado en tiempo, cada 15 minutos.

## Avisos

Cada 15 minutos (`pg_cron`) Nido revisa las reglas de cada hogar: crédito arriba del 30 % del ingreso por tarjeta, tarjeta al 70 % del límite, gastos hormiga sobre el tope, MSI arriba del 20 % del ingreso, demasiadas suscripciones del mismo tipo y pagos de tarjeta próximos. Los umbrales se ajustan en Más › Reglas de avisos.

Para recibirlos como notificación en el iPhone: abre Nido desde la pantalla de inicio (no desde Safari) › Más › Avisos › **Activar avisos**. Las llaves de Web Push se generan solas la primera vez; no hay que configurar nada.

## Calendario de iCloud

Más › Calendario de iCloud › **Crear liga** › Agregar al calendario. Incluye quincenas, pagos de tarjeta, metas e hitos, y cumpleaños. Se actualiza solo cada pocas horas.

## Consejero financiero

Más › **Consejero**. Aprende de ustedes de dos formas, sin inventar:

1. **De sus movimientos:** calcula su tasa de ahorro, cuántos meses aguanta su colchón, su número de libertad financiera (25 veces su gasto anual) y en cuántos años llegarían, y encuentra patrones (el día de la semana en que más gastan, categorías que se dispararon, el ritmo de la quincena, gastos hormiga en horas de trabajo).
2. **De lo que responden:** cada consejo se contesta con «Me sirvió», «Lo voy a intentar», «Ya lo hago» o «No aplica». Eso sube o baja los temas que les muestra. «Lo voy a intentar» guarda cómo estaba ese número y, si mejora, el consejero se los dice.

El **consejo del día** alterna hallazgos de sus números con ideas de libros de finanzas personales (con la fuente, en la Biblioteca), no se repite en tres semanas y llega como aviso push a las 8:00.

## Widget de pantalla de inicio (sin app nativa)

Con la app gratuita **Scriptable**: Más › Consejero › Widget de pantalla de inicio trae el script listo con la URL de su API. Muestra cuánto pueden gastar hoy, cuántos días quedan de la quincena y el consejo del día. Usa la misma clave de Fuentes y atajos. Para botones rápidos (registrar gasto, ticket), el widget de la app **Atajos**.

## Pareja y planeación

- **Saldo entre ustedes:** lo compartido que pagó cada quien (mitad o proporcional) y «Registrar pago» para quedar a mano.
- **Préstamos** con terceros, con abonos y vencidos.
- **Gastos anuales:** cuánto apartar en cada día de pago para que el seguro o el predial no sorprendan.
- **Aguinaldo:** tres planes (equilibrado, salir de deudas por avalancha, ahorrar más); todos cubren primero la cuesta de enero.
- **Patrimonio e inversiones:** lo que tienen menos lo que deben; foto mensual automática. Registra el saldo de tus cuentas y la tasa de tus tarjetas en Tarjetas y cuentas.
- **Reportes**, **deducibles** (se marcan en el detalle de un gasto) y **cita de dinero** mensual con sus acuerdos.

### Si cada quien ya creó su propio hogar

No hace falta borrar nada. Quien se va a mudar debe estar sola o solo en su hogar:

1. Tu pareja abre **Pareja** y toca «Generar código» (vence en 24 horas y sirve una vez).
2. Tú abres **Pareja**, escribes el código en «¿Tu pareja ya tiene su propio hogar en Nido?» y tocas «Unirme al hogar de mi pareja», y confirmas.
3. Todo lo tuyo (cuentas, movimientos, metas, MSI, cumpleaños, préstamos, inversiones, proyectos, categorías, claves de atajos…) pasa al hogar de tu pareja; **lo privado sigue privado**. Tu hogar anterior desaparece.

Si los dos tienen algo con la misma llave, manda lo del hogar al que te unes: presupuesto por concepto, categorías aprendidas, reglas de avisos y decisiones de suscripciones. Las categorías propias con el mismo nombre se fusionan, el patrimonio de cada mes se suma y las fotos de tickets y tarjetas se siguen viendo sin volver a subirlas.

## Etapa de cierre

- **Transferencias:** pagar la tarjeta desde débito, retirar del cajero o mover al ahorro no cuentan como gasto. En el registro rápido elige «Transferencia» (de una cuenta a otra). Los avisos de «Recibimos tu pago…» y «Retiro en cajero…» se reconocen solos.
- **Proyectos** (Más › Proyectos): Wybix, Juliette, la boda… Elige el proyecto al registrar un gasto y ve cuánto lleva cada uno; las metas con ese nombre aparecen en el proyecto.
- **Categorías propias** (Más › Categorías): cada una cuenta en un concepto del presupuesto.
- **Presupuesto excedido:** aviso cuando un concepto (Diversión, Variables…) llega a su tope en la quincena.
- **Regalos apartados:** los cumpleaños con presupuesto de regalo aparecen en Gastos anuales con lo que hay que apartar por quincena.
- **Salir de deudas** (Más › Salir de deudas): con su abono mensual, cuándo queda cada deuda en cero y cuánto pagan de intereses con avalancha o bola de nieve.
- **MSI automáticos:** los renglones «3 de 12» o «MSI» de un estado de cuenta se agregan a Meses sin intereses (sin duplicar si suben el mismo estado dos veces).
- **Foto del ticket:** en el detalle de un gasto. Se comprime (~150 KB) para cuidar el plan gratis.
- **Sin internet:** la app abre sin señal y el registro rápido se guarda en el iPhone con su hora; se sube solo al volver la señal.
- **Tarjetas con su diseño** (Tarjetas): cada cuenta se dibuja como tarjeta con los colores de su banco (BBVA, Banamex, Stori, Plata, RappiCard, Invex, PayPal, Nu…), con terminación y uso del límite. Para el diseño exacto, en la cuenta toca «Usar foto de mi tarjeta» y toma la foto del frente (tapa el número si viene completo al frente). La foto es privada del hogar.
- **Pantallas de estado:** enlace roto (404) con «Ir al inicio»; error inesperado con «Intentar de nuevo» en lugar de pantalla en blanco; franja «Sin conexión» mientras no hay señal; «Sin conexión» o el error del servidor en cada pantalla que carga datos; si Google regresa con error (cancelaste, tardó demasiado, Google no activado), el login lo explica; y una página sin conexión si la app se abre sin señal por primera vez.
- **Todo se puede corregir:** en un movimiento, monto, comercio, fecha y cuenta (y borrarlo). También se puede:
  - **Metas:** editarlas, quitar un aporte equivocado y archivarlas.
  - **Préstamos:** editarlos y deshacer un abono.
  - **Pagos entre ustedes:** borrar uno registrado por error.
  - **Inversiones:** actualizar su valor.
  - **Otros registros:** editar MSI, gastos anuales, cumpleaños, proyectos, categorías propias, el nombre del hogar y los acuerdos de la cita de dinero.

  Borrar siempre pide confirmación.
- **Sus datos** (Ajustes): exportar movimientos a CSV y borrar la cuenta (si tu pareja sigue en el hogar, lo que registró se queda).

> Las fotos de tickets y de tarjetas usan Supabase Storage. En la nube ya existe; en local solo si se levanta el servicio de Storage (`npx supabase start` sin excluirlo).
