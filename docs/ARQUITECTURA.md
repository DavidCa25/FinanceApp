# Nido — Arquitectura

> Finanzas en pareja, sin formularios. Documento de arquitectura v1 (30 nov 2026).
> Diseño de pantallas: lienzo «Nido – Finanzas en pareja» (Claude Design).

## 0. Restricciones que mandan

| Restricción                     | Consecuencia en la arquitectura                                                                                                                    |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **$0 de inversión**             | PWA (sin cuenta de Apple Developer), Supabase plan gratis, hosting gratis, sin agregador bancario de pago, OCR y lectura de PDF en el dispositivo. |
| **Sin Mac**                     | Nada que requiera Xcode en la fase gratis. App nativa solo cuando decidan pagar (EAS Build compila en la nube).                                    |
| **Multiplataforma a futuro**    | Un solo código con Expo (React Native + react-native-web): hoy web/PWA, mañana iOS y Android sin reescribir.                                       |
| **Lo menos formulario posible** | Toda la captura entra por una **tubería de ingesta** (Apple Pay, SMS, correo, estado de cuenta, ticket) a una **bandeja** donde solo se confirma.  |
| **Bancos ampliables**           | Los lectores de cada banco son **plantillas de datos versionadas**, no código: agregar un banco no requiere redeploy.                              |
| **En pareja**                   | Modelo «hogar» con miembros, visibilidad por registro y seguridad a nivel de fila (RLS) en Postgres.                                               |
| **Basada en libros**            | Reglas financieras como motor puro y configurable (activables desde la Biblioteca).                                                                |

---

## 1. Vista general

```mermaid
flowchart LR
  subgraph iPhone["iPhone de cada quien"]
    PWA["App Nido (PWA)\nExpo + react-native-web"]
    SC["Atajos de Apple\nNotificación del banco · Apple Pay · SMS\nCaptura de pantalla · Compartir · Siri"]
    LT["Texto en vivo (OCR de iOS)"]
  end
  subgraph Gmail["Correo"]
    GAS["Google Apps Script\n(revisa etiqueta 'Nido')"]
  end
  PAGES["Cloudflare Pages\n(hosting PWA, gratis)"]
  GOO["Google\n(inicio de sesión)"]
  subgraph Supabase["Supabase (plan gratis)"]
    AU["Auth\nGoogle OAuth"]
    API["Edge Function 'api'\nHono: ingest · alerts · ics"]
    DB[("Postgres\nRLS por hogar")]
    ST[("Storage privado\ntickets y estados")]
    RT["Realtime"]
    CRON["pg_cron"]
  end
  CAL["Calendario iCloud\n(suscripción .ics)"]

  LT --> SC
  SC -- "POST con token del dispositivo" --> API
  GAS -- "POST correo crudo" --> API
  PAGES --> PWA
  PWA -- "Entrar con Google" --> AU
  AU <--> GOO
  PWA <-- "supabase-js con sesión (RLS)" --> DB
  PWA <-- "cambios de la pareja" --> RT
  PWA -- "sube archivos" --> ST
  PWA -- "operaciones complejas" --> API
  CRON --> API
  API --> DB
  API --> ST
  API -- "Web Push" --> PWA
  API -- "feed .ics" --> CAL
```

**Idea central:** todo lo que pasa con su dinero se vuelve un **evento crudo** (`raw_events`) que se interpreta, se deduplica y aparece en la **bandeja** como movimiento _pendiente_. El usuario solo acepta o corrige, y cada corrección entrena las reglas de categorización.

---

## 2. Decisiones técnicas

| Área                     | Decisión                                                                                                                                                                                                                                       | Por qué                                                                                                                                                                                                                              | Alternativa descartada                                                                                                                |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| App                      | **Expo (SDK estable más reciente) + Expo Router + TypeScript estricto**                                                                                                                                                                        | Un código para web/iOS/Android; compila iOS en la nube cuando haya presupuesto.                                                                                                                                                      | Flutter (widgets/App Intents igual requieren nativo; ecosistema web más débil). Next.js solo-web (habría que reescribir para nativo). |
| Distribución fase 1      | **PWA** instalada con «Agregar a inicio»                                                                                                                                                                                                       | $0, sin Mac, notificaciones Web Push en iOS 16.4+ instalada.                                                                                                                                                                         | Expo Go (solo para desarrollo, no uso diario).                                                                                        |
| Estilos y temas          | **Design system propio con tokens tipados** (`packages/ui`): `ThemeProvider` claro/oscuro/sistema, roles de color, `StyleSheet` de React Native                                                                                                | Funciona igual en web y nativo sin plugins de compilación (más estable en el monorepo); el modo oscuro aplica a todas las pantallas porque los componentes usan roles, no colores.                                                   | NativeWind (agrega Babel/Metro/Tailwind al build; se descartó al implementar la fase 0).                                              |
| Animación                | **Reanimated + Moti**; **Skia** para efectos (aurora, brillo, anillos)                                                                                                                                                                         | Funcionan en web y nativo a 60 fps.                                                                                                                                                                                                  | Solo CSS (no llega a nativo).                                                                                                         |
| React Bits               | Componentes de React Bits **solo vía Expo DOM components** (`'use dom'`) para efectos decorativos; los componentes principales (pila de tarjetas, dock, contador, anillo) se **reimplementan** con Reanimated/Skia con el estilo de React Bits | React Bits es React DOM: en web funciona directo, en nativo necesita WebView (más pesado). Su licencia (MIT + Commons Clause) permite uso comercial dentro de una app; no permite revender los componentes como tal.                 | Usar React Bits para toda la UI (en nativo serían WebViews por todos lados).                                                          |
| Datos del servidor       | **TanStack Query** sobre repositorios (supabase-js) y la función `api` (cliente tipado de Hono), persistido en IndexedDB/AsyncStorage                                                                                                          | Caché, reintentos y cola de mutaciones offline.                                                                                                                                                                                      | Redux.                                                                                                                                |
| Estado local             | **Zustand** (tema, filtros, borradores)                                                                                                                                                                                                        | Mínimo y simple.                                                                                                                                                                                                                     | Context para todo.                                                                                                                    |
| Validación               | **Zod** compartido cliente/servidor                                                                                                                                                                                                            | Un solo esquema por entidad.                                                                                                                                                                                                         | —                                                                                                                                     |
| Autenticación            | **Supabase Auth con Google** (aprobado). Respaldo: código por correo (OTP) si el login de Google falla en la PWA de iOS                                                                                                                        | Sin servidor extra; `auth.uid()` funciona directo en las políticas RLS y en Realtime; gratis hasta 50 mil usuarios activos al mes. Detrás del puerto `AuthGateway`, así que cambiar de proveedor después es escribir otro adaptador. | Better Auth (requería servidor propio y armar RLS a mano).                                                                            |
| Backend                  | **Una Edge Function `api` en Supabase con Hono** como enrutador: ingesta de Atajos, procesamiento de estados, alertas, feed `.ics`. El CRUD normal va directo con supabase-js + RLS.                                                           | Lo mínimo de servidor; Hono da rutas y middleware limpios; todo en un solo proveedor.                                                                                                                                                | Cloudflare Workers (otro proveedor más sin necesidad).                                                                                |
| Base de datos y archivos | **Supabase**: Postgres + Storage + Realtime + `pg_cron`; migraciones SQL con Supabase CLI y tipos generados (`supabase gen types`)                                                                                                             | 500 MB BD y 1 GB archivos gratis; Postgres estándar, migrable si hace falta.                                                                                                                                                         | Neon (solo BD).                                                                                                                       |
| Hosting                  | **Cloudflare Pages**                                                                                                                                                                                                                           | Gratis, CDN, HTTPS, dominios `*.pages.dev`.                                                                                                                                                                                          | Vercel (también válido).                                                                                                              |
| Monorepo                 | **pnpm workspaces + Turborepo**                                                                                                                                                                                                                | Compartir dominio/parsers entre app y API.                                                                                                                                                                                           | Repos separados.                                                                                                                      |
| Pruebas                  | **Vitest** (dominio y parsers), **Playwright** (e2e web)                                                                                                                                                                                       | Los motores financieros deben estar probados con casos reales.                                                                                                                                                                       | —                                                                                                                                     |
| CI                       | **GitHub Actions** (lint, tipos, pruebas, migraciones)                                                                                                                                                                                         | Gratis dentro de los minutos del plan.                                                                                                                                                                                               | —                                                                                                                                     |

---

## 3. Estructura del repositorio

Monorepo organizado por **capas** (sección 15) y, dentro de la app, por **features** (cortes verticales). Identificadores en inglés; textos de interfaz en español.

```
repo/
├─ apps/
│  ├─ mobile/                      # Expo Router: web/PWA hoy, iOS/Android después
│  │  ├─ src/
│  │  │  ├─ app/                   # SOLO rutas (Expo Router): cada archivo monta una pantalla de una feature
│  │  │  ├─ features/              # un módulo por capacidad del producto
│  │  │  │  ├─ inbox/              # bandeja
│  │  │  │  │  ├─ screens/         # InboxScreen (composición, sin lógica)
│  │  │  │  │  ├─ components/      # InboxCard, InboxEmptyState
│  │  │  │  │  ├─ hooks/           # useInboxViewModel (estado de pantalla)
│  │  │  │  │  └─ index.ts         # API pública de la feature
│  │  │  │  ├─ cards/ goals/ budget/ household/ capture/ reports/ …
│  │  │  ├─ composition/           # raíz de composición: conecta casos de uso con adaptadores
│  │  │  └─ shared/                # utilidades de presentación transversales
│  │  └─ dom/                      # componentes 'use dom' (efectos React Bits)
├─ packages/
│  ├─ domain/                      # entidades, value objects, servicios y eventos de dominio (puro)
│  ├─ application/                 # casos de uso + puertos (interfaces) + DTOs
│  ├─ infrastructure/              # adaptadores: repositorios Postgres, storage, auth, push, OCR, PDF
│  ├─ parsers/                     # estrategias por banco y canal + fixtures reales anonimizados
│  ├─ ui/                          # design system: tokens, tema claro/oscuro, primitivas, componentes
│  └─ schemas/                     # (fase 1+) Zod compartido: contratos de API e ingesta
├─ supabase/
│  ├─ migrations/                  # SQL versionado + políticas RLS
│  ├─ functions/api/               # Edge Function con Hono: ingesta, estados, alertas, ics
│  │  ├─ routes/                   # controladores delgados: validan, llaman caso de uso, responden
│  │  ├─ middleware/               # token de dispositivo, sesión, límites, errores
│  │  └─ composition.ts            # raíz de composición del servidor
│  └─ seed.sql                     # categorías, conceptos, reglas de libros, plantillas de bancos
├─ shortcuts/                      # Atajos de Apple exportados + guía
└─ docs/
```

**Regla de dependencias** (verificada en CI con `dependency-cruiser`):
`domain` ← `application` ← `infrastructure` / `parsers` ← `apps/*`. `ui` no conoce el dominio; las features usan `ui` y `application`. Nada importa hacia afuera de su capa.

---

## 4. Modelo de datos

Convenciones: dinero en **centavos enteros** (`bigint`), moneda `MXN` por defecto; fechas en `timestamptz` y cálculos de quincena en `America/Mexico_City`; todas las tablas llevan `household_id`, `created_by`, `created_at`, `updated_at`.

### 4.1 Hogar, personas y fechas de pago

Los usuarios viven en `auth.users` de **Supabase Auth** (login con Google). Encima, tablas propias en el esquema `public`:

| Tabla                | Campos clave                                                                                                                                                                                                                                          |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`           | `id` = `auth.users.id`, nombre, avatar (de Google), preferencias (tema, ocultar montos)                                                                                                                                                               |
| `households` (hogar) | nombre, reparto por defecto (`proporcional` / `mitad`), periodo del presupuesto                                                                                                                                                                       |
| `household_members`  | usuario, hogar, rol, alias, `income_share` calculado de los ingresos                                                                                                                                                                                  |
| `household_invites`  | **código corto de 6 caracteres**, expira en 24 h, permisos propuestos, usado por                                                                                                                                                                      |
| `pay_schedules`      | por miembro y fuente de ingreso: frecuencia (`semanal`, `catorcenal`, `quincenal`, `mensual`, `irregular`), días (ej. 15 y último, o 10 y 25), regla de fin de semana/festivo (`dia_habil_anterior`, `siguiente`, `igual`), **vigente desde / hasta** |
| `ingest_tokens`      | token por dispositivo/atajo (**guardado como hash**), nombre, último uso, revocado                                                                                                                                                                    |

**Fechas de pago configurables.** Nada en la app asume «15 y último»: todo se calcula desde `pay_schedules`. Si alguien cambia de trabajo, se cierra el calendario actual (`vigente_hasta`) y se abre uno nuevo, así el historial y los reportes de quincenas pasadas siguen cuadrando. El «periodo» del presupuesto del hogar se arma con las fechas de pago de los dos (por defecto, el calendario del ingreso principal), y la calculadora de metas usa los periodos reales en lugar de quincenas fijas. Se configura en Ajustes › Ingresos y en el registro inicial.

### 4.2 Cuentas y movimientos

| Tabla                  | Campos clave                                                                                                                                                                                                                                                                      |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `accounts`             | tipo (`credito`, `debito`, `efectivo`, `paypal`, `inversion`), banco, últimos 4, límite, día de corte, día límite de pago, dueño, **visibilidad**                                                                                                                                 |
| `transactions`         | monto, fecha, `account_id`, comercio (crudo y normalizado), `category_id`, `project_id`, `paid_by`, reparto (`mitad`, `proporcional`, `porcentaje`, `solo_yo`), **estado** (`pendiente`, `confirmado`, `descartado`), ubicación (lat/lng + texto), nota, deducible, `msi_plan_id` |
| `transaction_sources`  | une un movimiento con 1..n eventos crudos (Apple Pay + SMS + ticket = un solo gasto)                                                                                                                                                                                              |
| `raw_events`           | canal (`applepay`, `sms`, `email`, `estado`, `ticket`, `manual`), payload JSON, versión de parser, resultado, error                                                                                                                                                               |
| `merchants`            | nombre normalizado, alias, categoría sugerida, es «hormiga»                                                                                                                                                                                                                       |
| `categorization_rules` | patrón de comercio → categoría/proyecto/quién; aprendidas de correcciones; prioridad                                                                                                                                                                                              |
| `receipt_items`        | artículos del ticket con a quién pertenecen                                                                                                                                                                                                                                       |
| `attachments`          | ruta en Storage, tipo (`ticket`, `estado`), hash, ligado a movimiento/estado                                                                                                                                                                                                      |

### 4.3 Planeación

| Tabla                                  | Campos clave                                                                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `categories`                           | nombre, **concepto** (`fijo`, `variable`, `ahorro`, `inversion`, `vacaciones`, `diversion`, `salud`, `regalos`), grupo 50/30/20 |
| `projects`                             | Pareja, Wybix, Juliette, Inversiones… (extensible)                                                                              |
| `budgets`                              | periodo (quincena), categoría, monto                                                                                            |
| `incomes`                              | miembro, tipo (`fijo`, `variable`, `anual`), monto, frecuencia, fecha esperada                                                  |
| `goals`                                | nombre, monto meta, fecha, alcance (`mia`, `pareja`), proyecto, frecuencia de aporte                                            |
| `goal_milestones`                      | anticipos/pagos parciales con fecha (ej. anticipo hotel 15 mar)                                                                 |
| `goal_contributions`                   | aportes reales                                                                                                                  |
| `recurring`                            | suscripciones y gastos anuales: monto, frecuencia, próxima fecha, cuenta, último uso detectado                                  |
| `msi_plans`                            | compra, total, meses, inicio, cuenta, pagos hechos                                                                              |
| `loans` / `loan_payments`              | préstamos a terceros (me deben / debo) y abonos                                                                                 |
| `settlements`                          | saldos entre la pareja marcados como pagados                                                                                    |
| `investments` / `investment_snapshots` | posiciones por proyecto y su valor en el tiempo                                                                                 |
| `statements`                           | cuenta, periodo, fecha de corte, pago mínimo, pago para no generar intereses, fecha límite                                      |
| `events`                               | cumpleaños, viajes, eventos; monto de regalo; recurrencia anual                                                                 |
| `net_worth_snapshots`                  | foto mensual de activos y pasivos                                                                                               |

### 4.4 Avisos y reglas

| Tabla                | Campos clave                                                                                        |
| -------------------- | --------------------------------------------------------------------------------------------------- |
| `rule_settings`      | reglas de libros activas por hogar y sus umbrales (30% crédito, 70% límite, 20% MSI, tope hormiga…) |
| `alerts`             | tipo, severidad, mensaje, enlace, leído, enviado por push                                           |
| `push_subscriptions` | suscripciones Web Push por dispositivo                                                              |
| `parser_templates`   | banco, canal, versión, patrones y mapeo de campos, activo, ejemplos de prueba                       |

### 4.5 Privacidad entre la pareja (RLS)

Cada registro sensible tiene `visibility`:

- `compartido` → lo ven los dos.
- `privado` → solo quien lo creó.
- `solo_totales` → la pareja ve **agregados** (ej. % usado de la tarjeta), nunca cada compra.

Políticas RLS con `auth.uid()` de Supabase Auth:

1. Una función `is_household_member(household_id)` (security definer) decide la pertenencia.
2. `compartido`: cualquier miembro del hogar lee; `privado`: solo `created_by = auth.uid()`; `solo_totales`: la pareja no ve filas, solo **vistas/funciones** que devuelven sumas (ej. % usado de la tarjeta).
3. Escrituras: solo miembros del hogar, y solo el autor edita sus registros privados.
4. La ingesta desde Atajos no trae sesión: la función `api` valida el **token del dispositivo**, resuelve usuario y hogar, y escribe con permisos de servicio **acotados a ese hogar** (nunca expuestos a la app).
5. Pruebas automáticas de políticas con usuarios de prueba (pgTAP).

Esto implementa los interruptores de la pantalla «Invita a tu pareja». Sincronización entre los dos teléfonos: **Supabase Realtime** (respeta RLS) + Web Push para avisos.

---

## 5. Tubería de captura (el corazón de la app)

```mermaid
flowchart TD
  N0[Notificación de la app del banco\nAtajo 'Notificación' iOS 26+] --> I
  S0[Captura de pantalla de movimientos\nAtajo 'Captura de pantalla' + OCR] --> I
  A[Apple Pay\nAtajo 'Transacción'] --> I
  B[SMS del banco\nAtajo 'Mensaje'] --> I
  C[Correo del banco\nApps Script] --> I
  D[Estado de cuenta\nPDF/Excel/CSV] --> X[Extracción en el dispositivo\npdf.js · SheetJS]
  X --> I
  E[Ticket\nTexto en vivo de iOS o Tesseract.js] --> I
  F[Registro rápido / voz] --> I
  I["API /ingest\n(valida token, guarda raw_event)"] --> P[Motor de plantillas\nbanco × canal × versión]
  P --> N[Normalizar\ncomercio, monto, tarjeta, fecha]
  N --> U{¿Ya existe el cargo?\ndedupe}
  U -- sí --> M[Unir como nueva fuente\ndel mismo movimiento]
  U -- no --> K[Categorizar\nreglas aprendidas → sugerencia]
  K --> Q[(transaction\nestado = pendiente)]
  M --> Q
  Q --> R[Bandeja\naceptar · cambiar · después]
  R -- corrección --> L[Aprender regla\ncategorization_rules]
```

### 5.1 Canales

| Canal                                                                | Cómo llega (gratis)                                                                                                                                                                                                                                                                | Notas                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Notificación de la app del banco** (canal principal)               | Automatización de Atajos **«Cuando reciba una notificación»** de una app específica (BBVA, Stori, Plata, Rappi, Invex, Banamex, PayPal), filtrada por palabras como «compra», «cargo», «pago». El atajo toma **título y cuerpo** de la notificación → `POST /ingest/notificacion`. | Disponible desde iOS 26. Hay reportes de que no se dispara en todas las notificaciones (sin error visible) → por eso existen los respaldos de abajo. Falta confirmar en sus iPhones que pueda correr sin pedir confirmación y qué texto exacto manda cada banco. Una app web no puede leer notificaciones de otras apps; esto se resuelve 100% con Atajos, sin app nativa. |
| **Captura de pantalla de movimientos** (respaldo y «ponerse al día») | Automatización **«Captura de pantalla»** (iOS 26): al tomar captura de la lista de movimientos de la app del banco, el atajo extrae el texto con el OCR de iOS → `POST /ingest/captura`. Plantilla por banco para la **pantalla de movimientos** (varias compras por captura).     | Si se perdió una notificación, una captura semanal de cada app la recupera; la deduplicación evita repetidos.                                                                                                                                                                                                                                                              |
| **Apple Pay**                                                        | Automatización «Transacción» de Atajos → `POST /ingest/applepay` con monto, comercio, tarjeta, hora y «ubicación actual».                                                                                                                                                          | Apple no entrega terminal ni dirección exacta del comercio; a veces el disparador falla o llega vacío → la bandeja permite corregir y el SMS/estado lo respalda.                                                                                                                                                                                                           |
| **SMS**                                                              | Automatización «Mensaje» que contenga palabras como «compra», «cargo» → `POST /ingest/sms` con texto y remitente.                                                                                                                                                                  | Banamex usa el 22621; BBVA migra a mensajes RCS verificados (validar que el disparador los capte).                                                                                                                                                                                                                                                                         |
| **Correo** (secundario)                                              | Etiqueta «Nido» en Gmail + **Google Apps Script** con disparador por tiempo que manda los correos nuevos a `/ingest/email`.                                                                                                                                                        | Útil sobre todo para PayPal y suscripciones; los bancos ya casi no mandan correo por compra.                                                                                                                                                                                                                                                                               |
| **Estado de cuenta**                                                 | Subida en la app o «Compartir → Enviar a Nido». El **PDF se lee en el dispositivo** (pdf.js, Excel con SheetJS); solo se mandan las filas extraídas.                                                                                                                               | La contraseña del PDF nunca sale del teléfono. Concilia: ya registrados, nuevos, montos distintos, MSI detectados.                                                                                                                                                                                                                                                         |
| **Ticket**                                                           | En el iPhone: Atajo con «Extraer texto de imagen» (OCR de Apple, gratis y bueno) → `/ingest/ticket`. En la PWA: cámara + Tesseract.js (español).                                                                                                                                   | Se empareja con el cargo del mismo monto ±48 h. Interfaz `ReceiptReader` lista para cambiar a un lector con IA si después lo pagan.                                                                                                                                                                                                                                        |
| **Manual / voz**                                                     | Teclado rápido o «Oye Siri, gasté 80 en tacos» (Atajo con dictado).                                                                                                                                                                                                                | Analizador de texto libre local ("350 cena con Juliette").                                                                                                                                                                                                                                                                                                                 |

### 5.2 Plantillas de bancos (ampliables)

Una plantilla = `{ banco, canal, version, detectar: [patrones], campos: { monto, comercio, tarjeta, fecha }, ejemplos: [...] }`. El motor prueba plantillas activas en orden; si ninguna coincide, el evento queda como **«no reconocido»** en la bandeja con el texto original y un botón «Enseñar este formato».

Bancos iniciales: BBVA, Banamex, Stori, RappiCard, Plata, Invex, PayPal. Cada plantilla se acompaña de **ejemplos reales anonimizados** en `packages/parsers/fixtures` y una prueba automática. **Pendiente:** conseguir un aviso real de cada banco.

### 5.3 Deduplicación

Dos eventos son el mismo cargo si: mismo monto exacto, misma cuenta (o compatible: Apple Pay «BBVA» ↔ SMS «tarjeta terminación 2210»), diferencia ≤ 48 h y comercio similar (trigramas `pg_trgm`). Si hay duda, se crea pendiente con la marca «¿duplicado?».

### 5.4 Seguridad de la ingesta

- Token por dispositivo, revocable, guardado como hash; se envía en encabezado.
- Límite de peticiones por token; payload máximo; validación con Zod.
- Nunca se guardan contraseñas bancarias ni números completos de tarjeta (solo últimos 4).

---

## 6. Motores de dominio (`packages/domain`)

Funciones puras, sin red, probadas con Vitest. Corren igual en el teléfono (respuesta instantánea) y en el servidor (avisos programados).

| Motor                     | Entrada → salida                                                                                                                                                                                                                               |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Quincenas**             | fechas de pago (15 y último, configurable) → lista de quincenas entre dos fechas.                                                                                                                                                              |
| **Planificador de metas** | meta, ahorrado, fecha, hitos (anticipos), frecuencia → aporte por periodo y tabulador. Regla: `aporte = máx( (meta − ahorrado) / periodos_totales , para cada hito: (hito − ahorrado) / periodos_hasta_hito )`.                                |
| **Presupuesto**           | ingreso + conceptos → asignación por concepto y grupos necesidades/gustos/futuro.                                                                                                                                                              |
| **Reparto en pareja**     | gasto + tipo de reparto + `income_share` → cuánto le toca a cada quien; saldo neto entre los dos.                                                                                                                                              |
| **Alertas**               | estado del hogar → avisos: crédito usado > 30% del ingreso, tarjeta ≥ 70% del límite, hormiga sobre tope o creciendo, MSI > 20% del ingreso, suscripción sin uso, demasiadas suscripciones de un tipo, meta atrasada, pago de tarjeta próximo. |
| **Gastos anuales**        | lista con fecha → monto por quincena para cada uno y total.                                                                                                                                                                                    |
| **MSI**                   | planes activos → compromiso mensual, simulador «¿y si compro X a N meses?».                                                                                                                                                                    |
| **Aguinaldo**             | monto + deudas + cuesta de enero + metas → planes (equilibrado, matar deudas, ahorrar más).                                                                                                                                                    |
| **Patrimonio**            | cuentas, inversiones, deudas, MSI → patrimonio neto.                                                                                                                                                                                           |
| **Hormiga**               | comercio + monto + frecuencia → ¿es gasto hormiga?                                                                                                                                                                                             |

Las **reglas de libros** (págate primero, hormiga, automatízalo, 50/30/20, gastos sin culpa, fondo de emergencia primero, avalancha de deudas, crédito < 30%) son configuración en `rule_settings` + texto de la Biblioteca; cada alerta guarda qué regla la generó.

---

## 7. Procesos en segundo plano

Se programan con **`pg_cron`** + `pg_net`, que llaman a rutas de la función `api`.

| Proceso            | Cuándo                                   | Qué hace                                                                                          |
| ------------------ | ---------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `alerts`           | cada 15 min y al confirmar un movimiento | Evalúa reglas, crea `alerts`, envía **Web Push** (VAPID, gratis).                                 |
| `recurring-detect` | diario                                   | Detecta suscripciones (mismo comercio y monto cada mes) y gastos anuales.                         |
| `dia-de-pago`      | según `pay_schedules` de cada quien      | Aviso «hoy toca apartar $X» y crea los apartados sugeridos.                                       |
| `snapshots`        | mensual                                  | Patrimonio neto e inversiones.                                                                    |
| `cleanup`          | semanal                                  | Borra archivos de estados ya procesados (si el usuario lo eligió) para cuidar el 1 GB de Storage. |
| `keepalive`        | —                                        | No hace falta: la actividad diaria evita la pausa por inactividad del plan gratis.                |

**Calendario iCloud:** la ruta `ics` de la API publica un feed privado por hogar (`/ics/{token}.ics`) con cumpleaños, quincenas, pagos de tarjeta, metas y gastos anuales. Se agrega en iCloud como calendario suscrito (Nido → iCloud, solo lectura). La escritura en ambos sentidos llega con la app nativa (EventKit).

---

## 8. Front-end

### 8.1 Navegación (Expo Router)

```
(auth)/bienvenida · unirse
(tabs)/inicio · bandeja · registrar(modal) · metas · mas
mas/tarjetas · tarjetas/[id] · msi · movimientos · movimientos/[id]
mas/efectivo · ingresos · prestamos · avisos · fuentes
mas/balance · cita-de-dinero · calendario
mas/presupuesto · gastos-anuales · aguinaldo · suscripciones
mas/inversiones · patrimonio · reportes · deducibles · biblioteca · ajustes
captura/ticket · captura/estado
```
Rutas con enlace profundo para los Atajos (ej. `/captura/ticket`) → el widget de Atajos abre directo la pantalla.

### 8.2 Sistema de diseño (`packages/ui`)

- **Tokens:** colores (tinta `#0F1115`, brote `#C8F65A`, alerta `#E8553A`, superficie, fondo, texto 2) con su versión oscura; tipografía (Space Grotesk para cifras/títulos, Inter para texto); radios; espacios; sombras; curvas de animación.
- **Primitivas:** Texto, Cifra (con contador animado), Tarjeta, Chip, Interruptor, Segmentado, Barra/Anillo de progreso, Hoja inferior, Lista animada, Teclado numérico.
- **Componentes con movimiento:** pila de tarjetas, carrusel con brillo, tarjeta-bandeja deslizable, dock, aurora (Skia), botón con borde animado, texto brillante.
- **Accesibilidad:** contraste AA en ambos temas, objetivos táctiles ≥ 44 px, `prefers-reduced-motion` desactiva animaciones, etiquetas para lector de pantalla.

### 8.3 PWA

Manifest con íconos de Nido, service worker (Workbox) para uso sin conexión, cola de mutaciones offline, Web Push. Modo «ocultar montos» y bloqueo con passkey/WebAuthn (equivalente web a Face ID).

---

## 9. Seguridad y privacidad

- **Supabase Auth con Google** (flujo PKCE). Respaldo: código por correo. Sign in with Apple cuando exista cuenta de desarrollador; en la app nativa, Google nativo con `signInWithIdToken`.
- **Riesgo a probar en la fase 0:** el login de Google dentro de la PWA instalada en iPhone (la PWA y Safari no comparten almacenamiento). Si falla, se usa el código por correo en la PWA y Google en navegador/nativo.
- Sesión en almacenamiento local en web; en nativo, SecureStore.
- **RLS en todas las tablas** con contexto por petición (sección 4.5) + filtro por hogar en la API; pruebas automáticas de políticas (un miembro no puede leer lo privado del otro).
- Storage privado; la API entrega URLs firmadas de corta duración para subir/ver archivos.
- Sin contraseñas bancarias, sin números completos de tarjeta, PDFs descifrados solo en el dispositivo.
- La app solo lleva la **llave pública** de Supabase (segura gracias a RLS). La llave de servicio, VAPID y el secreto de Google viven como **secretos de Supabase**, nunca en la app ni en el repositorio.
- **Respaldo:** el plan gratis no tiene restauración a un punto en el tiempo → exportación CSV desde Ajustes + respaldo semanal cifrado (GitHub Action con `pg_dump` cifrado).

---

## 10. Costos

| Servicio                                              | Plan                                                                                                                           | Costo |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ----- |
| Supabase                                              | Gratis (500 MB BD, 1 GB archivos, 2 proyectos)                                                                                 | $0    |
| Cloudflare Pages                                      | Gratis                                                                                                                         | $0    |
| Supabase Auth + Google OAuth                          | Gratis (hasta 50 mil usuarios activos/mes)                                                                                     | $0    |
| GitHub + Actions                                      | Gratis                                                                                                                         | $0    |
| Google Apps Script                                    | Gratis                                                                                                                         | $0    |
| OCR (Apple Live Text / Tesseract.js), pdf.js, SheetJS | Open source / en el dispositivo                                                                                                | $0    |
| Web Push                                              | Estándar abierto                                                                                                               | $0    |
| **Opcional después**                                  | Apple Developer (app nativa y widgets) 99 USD/año · Google Play 25 USD una vez · dominio ~10 USD/año · IA para tickets por uso | —     |

Capacidad estimada del plan gratis: imágenes de ticket comprimidas (~1600 px, ~200 KB) → miles de tickets por GB; la BD de una pareja ocupa pocos MB al año.

---

## 11. Plan por fases

| Fase                                 | Entrega                                                                                                                                                                                                                          | Pantallas                                                                                                                    |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **0. Base**                          | Monorepo, Expo web, Supabase local, tokens + tema claro/oscuro, CI, despliegue PWA                                                                                                                                               | —                                                                                                                            |
| **1. MVP diario**                    | Auth, hogar + código de pareja, cuentas/tarjetas, registro rápido, **atajo Apple Pay**, bandeja, movimientos, detalle de gasto, presupuesto por quincena, metas + calculadora, inicio                                            | Bienvenida, Unirse, Inicio, Bandeja, Registro, Tarjetas, Detalle, Presupuesto, Metas, Calculadora, Movimientos, Más, Ajustes |
| **2. Captura total**                 | Atajo de notificaciones + plantillas (notificación, captura de pantalla, SMS, correo) de los 7 bancos, estados de cuenta, tickets, deduplicación, aprendizaje de categorías, MSI, suscripciones, alertas + Web Push, feed iCloud | Fuentes, Subir estado, Ticket, MSI, Suscripciones, Avisos, Calendario, Atajos                                                |
| **3. Pareja y planeación**           | Reparto y saldos, efectivo, préstamos, ingresos, gastos anuales, aguinaldo, inversiones, patrimonio, reportes, cita de dinero, deducibles, biblioteca                                                                            | Resto de pantallas                                                                                                           |
| **4. Nativo (cuando decidan pagar)** | Build iOS con EAS, widgets (WidgetKit), App Intents para Siri/Atajos, push nativo, EventKit, Android                                                                                                                             | Widgets                                                                                                                      |

Criterio para pasar de fase: lo usan los dos a diario durante 2 semanas sin volver a capturar a mano.

**Estado:** fases 0, 1, 2 y 3 terminadas, más una etapa de cierre (transferencias, proyectos, categorías propias, plan de deudas, MSI desde estados de cuenta, fotos de tickets, modo sin internet, exportar y borrar la cuenta). Decisiones que se tomaron en el camino:

- **Widgets antes de la app nativa:** con la app gratuita Scriptable, que lee `GET /api/widget` (disponible de hoy y consejo del día) con la clave del iPhone; los botones rápidos, con el widget de Atajos. WidgetKit llega en la fase 4.
- **Consejero financiero (fase 3):** motor puro en `packages/domain/src/insights` (patrones de gasto, salud financiera, libertad financiera, catálogo de lecciones con su fuente y elección del consejo del día). Aprende de los movimientos y de las respuestas a cada consejo (`daily_tips.feedback`), y mide si lo que intentaron funcionó (`baseline`). La tarea diaria (`pg_cron` → `/jobs/daily`, 8:00) genera el consejo de cada persona, lo manda por Web Push y guarda la foto mensual del patrimonio. No usa modelos de lenguaje de pago.

---

## 12. Riesgos y cómo se mitigan

| Riesgo                                                 | Mitigación                                                                                                                                                                                                 |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| El disparador de Apple Pay falla o llega vacío         | Respaldo por SMS/correo/estado + deduplicación; la bandeja muestra lo incompleto.                                                                                                                          |
| Formatos de avisos de bancos desconocidos o cambiantes | Plantillas versionadas como datos + «Enseñar este formato» + pruebas con ejemplos reales.                                                                                                                  |
| Los bancos avisan casi solo por notificación de su app | Atajo «Cuando reciba una notificación» (iOS 26+) como canal principal; como puede saltarse algunas, respaldo con Apple Pay, captura de pantalla de movimientos y estado de cuenta mensual + deduplicación. |
| Login de Google en la PWA de iOS                       | Probarlo primero; respaldo con código por correo.                                                                                                                                                          |
| Límites del plan gratis de Supabase                    | Compresión de imágenes, limpieza de estados, monitoreo de uso; plan de salida a Postgres estándar (migraciones SQL portables).                                                                             |
| Limitaciones de PWA en iOS                             | Instalación en inicio obligatoria para push; Atajos cubren widgets y Siri; ruta clara a nativo.                                                                                                            |
| Licencia de React Bits                                 | Uso dentro de la app permitido; no redistribuir los componentes como biblioteca. Verificar LICENSE.md antes de comercializar.                                                                              |

---

## 13. Pendientes antes de programar

1. **Prueba de la notificación en sus iPhones:** crear a mano el atajo «Cuando reciba una notificación» de una app de banco y confirmar que corre sin preguntar y qué título/cuerpo trae. Mandar capturas de las notificaciones de compra de cada banco (datos sensibles tapados).
2. ~~Días de pago~~ → 15 y último por defecto, **configurables** (`pay_schedules`). Falta: reparto por defecto (60/40 proporcional o 50/50).
3. Nombre definitivo → define dominio, íconos y el texto de los Atajos.
4. Crear los proyectos gratuitos de Supabase y Cloudflare y el cliente OAuth de Google (lo hacen ustedes; las llaves secretas nunca en el chat).

---

## 14. Librerías

Criterio: usar librería siempre que resuelva algo que no es el núcleo del producto; escribir a mano solo los motores financieros y los lectores de bancos (lo que hace única a la app).

| Necesidad                    | Librería                                                                                              | Notas                                              |
| ---------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| App multiplataforma y rutas  | `expo`, `expo-router`                                                                                 | Enlaces profundos para los Atajos.                 |
| Estilos y tema claro/oscuro  | `packages/ui` (tokens + `ThemeProvider` + `StyleSheet`)                                               | Sin librería externa de estilos.                   |
| Animación y gestos           | `react-native-reanimated`, `react-native-gesture-handler`, `moti`                                     | Pila de tarjetas, bandeja deslizable, dock.        |
| Efectos gráficos             | `@shopify/react-native-skia`                                                                          | Aurora, brillo, anillos.                           |
| Efectos React Bits           | Componentes de React Bits copiados con su CLI, dentro de `'use dom'`                                  | Solo decorativos.                                  |
| Hoja inferior                | `@gorhom/bottom-sheet`                                                                                | Registro rápido, filtros.                          |
| Gráficas                     | `victory-native` (Skia)                                                                               | Reportes, patrimonio.                              |
| Íconos                       | SVG propios con `react-native-svg`                                                                    | Set de Nido ya diseñado.                           |
| Cliente de datos y auth      | `@supabase/supabase-js`                                                                               | Login con Google, CRUD con RLS, Storage, Realtime. |
| Migraciones y tipos          | Supabase CLI (`supabase migration`, `supabase gen types`), `pgTAP`                                    | Pruebas de políticas RLS.                          |
| Backend                      | `hono` (+ `hono/client` para RPC tipado)                                                              | Dentro de la Edge Function `api` (Deno).           |
| Login nativo (fase 4)        | `@react-native-google-signin/google-signin`                                                           | Con `signInWithIdToken`.                           |
| Archivos                     | `@supabase/storage-js` (solo en la API)                                                               | URLs firmadas.                                     |
| Datos del servidor / local   | `@tanstack/react-query` (+ persistencia), `zustand`                                                   | Cola offline.                                      |
| Validación                   | `zod`                                                                                                 | Compartido app/API/parsers.                        |
| Dinero                       | `dinero.js`                                                                                           | Centavos y formato MXN sin errores de redondeo.    |
| Fechas y zona horaria        | `date-fns`, `@date-fns/tz`                                                                            | Quincenas en `America/Mexico_City`.                |
| Días festivos                | `date-holidays`                                                                                       | Regla de pago en día hábil anterior.               |
| Búsqueda difusa de comercios | `fuse.js` (cliente) + `pg_trgm` (BD)                                                                  | Normalizar «STARBUCKS RFMA 123» → Starbucks.       |
| Leer PDF de estados          | `pdfjs-dist` (en el dispositivo)                                                                      | Soporta PDF con contraseña.                        |
| Leer Excel/CSV               | `xlsx` (SheetJS, desde su CDN oficial) y `papaparse`                                                  | La versión de npm de SheetJS está desactualizada.  |
| OCR en la PWA                | `tesseract.js` (español)                                                                              | En iPhone se prefiere el OCR de iOS vía Atajos.    |
| Comprimir fotos              | `browser-image-compression` (web), `expo-image-manipulator` (nativo)                                  | ~200 KB por ticket.                                |
| Cámara                       | `expo-camera`, `expo-image-picker`                                                                    |                                                    |
| Calendario iCloud            | `ics`                                                                                                 | Genera el feed `.ics`.                             |
| Web Push                     | `web-push` (o implementación con Web Crypto en Deno)                                                  | VAPID.                                             |
| PWA / offline                | `workbox`                                                                                             | Service worker.                                    |
| Monorepo y calidad           | `pnpm`, `turbo`, `typescript`, `biome` (lint + formato), `dependency-cruiser` (fronteras entre capas) |                                                    |
| Variantes de componentes     | Props tipadas (`variant`, `tone`) en cada componente                                                  | Sin librería extra.                                |
| Catálogo de componentes      | `storybook` (web)                                                                                     | Estados claro/oscuro, vacío, error.                |
| Pruebas                      | `vitest`, `@playwright/test`, `msw`                                                                   | Fixtures reales de bancos en `packages/parsers`.   |
| Errores en producción        | `@sentry/react-native` (plan gratis)                                                                  | Opcional.                                          |
| Fase nativa                  | `expo-calendar`, `expo-notifications`, `expo-local-authentication`, `@bacons/apple-targets` (widgets) | Fase 4.                                            |

---

## 15. Arquitectura de software y código limpio

### 15.1 Capas (Clean Architecture / hexagonal)

```mermaid
flowchart TB
  P["Presentación\npantallas · componentes · view-models (hooks)"] --> A
  I["Infraestructura\nrepositorios Postgres · Storage · Auth · Web Push · OCR · PDF"] --> A
  A["Aplicación\ncasos de uso · puertos (interfaces) · DTOs"] --> D
  D["Dominio\nentidades · value objects · servicios · eventos · errores"]
```

| Capa                | Contiene                                                                                                                                                                                                                                                                                                     | No puede                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| **Dominio**         | `Money`, `Percentage`, `PayPeriod`, `CardLast4` (value objects); `Transaction`, `Account`, `Goal`, `Household` (entidades con invariantes); `GoalPlanner`, `SplitCalculator`, `AlertEngine`, `Deduplicator` (servicios); `TransactionConfirmed`, `GoalFellBehind` (eventos)                                  | Importar React, Supabase, fechas del sistema o red.                |
| **Aplicación**      | Casos de uso: `IngestRawEvent`, `ConfirmInboxItem`, `PlanGoal`, `InvitePartner`, `ImportStatement`, `ScanReceipt`, `SettleBalance`… Puertos: `TransactionRepository`, `AccountRepository`, `AuthGateway`, `FileStorage`, `Notifier`, `Clock`, `OcrReader`, `StatementReader`, `ParserRegistry`, `UnitOfWork` | Saber qué base de datos, proveedor de login o librería hay detrás. |
| **Infraestructura** | Adaptadores que implementan los puertos: `SupabaseTransactionRepository`, `SupabaseFileStorage`, `SupabaseAuthGateway` (Google), `WebPushNotifier`, `PdfJsStatementReader`, `TesseractOcrReader`, `ShortcutOcrReader`                                                                                        | Tener reglas de negocio.                                           |
| **Presentación**    | Pantallas que solo componen; `useXxxViewModel` que llama casos de uso vía TanStack Query; componentes del design system                                                                                                                                                                                      | Hacer cálculos financieros o consultas directas.                   |

**Raíz de composición:** un solo lugar por app (`composition/`) crea los adaptadores y los inyecta en los casos de uso (inyección de dependencias por constructor, sin librería). En pruebas se inyectan dobles en memoria (`InMemoryTransactionRepository`, `FixedClock`). Cambiar de proveedor de login, base de datos u OCR = escribir otro adaptador, sin tocar dominio ni pantallas.

**Lecturas y escrituras separadas (CQRS ligero):** los comandos pasan por casos de uso y entidades; las pantallas de consulta (reportes, listas) leen de vistas/consultas optimizadas a través de `QueryService`s, sin cargar entidades completas.

### 15.2 Patrones de diseño y dónde se usan

| Patrón                            | Uso concreto                                                                                                                                                                                                                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Value Object**                  | `Money` (centavos + moneda, operaciones seguras), `PayPeriod`, `Percentage`, `DateRange`.                                                                                                                                                        |
| **Repository**                    | Acceso a datos por agregado (`TransactionRepository`, `GoalRepository`…).                                                                                                                                                                        |
| **Adapter**                       | Cada servicio externo detrás de un puerto (auth, storage, push, OCR, lector de PDF).                                                                                                                                                             |
| **Strategy**                      | Lector por banco y canal (`BbvaNotificationParser`, `BanamexSmsParser`…), tipos de reparto (`EqualSplit`, `ProportionalSplit`, `PercentageSplit`), métodos de presupuesto (40/30/30, sobres), calendarios de pago (semanal, quincenal, mensual). |
| **Chain of Responsibility**       | Tubería de ingesta: validar → elegir parser → normalizar → deduplicar → categorizar → guardar; cada eslabón con una sola responsabilidad.                                                                                                        |
| **Specification**                 | Reglas de alertas componibles (`CreditUsageAboveIncomeShare.and(NotDismissedThisPeriod)`), filtros de movimientos.                                                                                                                               |
| **Factory**                       | `TransactionFactory.fromRawEvent()`, `ParserRegistry.for(bank, channel)`.                                                                                                                                                                        |
| **Eventos de dominio (Observer)** | `TransactionConfirmed` → recalcular presupuesto, evaluar alertas, aprender regla de categoría; desacopla módulos.                                                                                                                                |
| **Unit of Work**                  | Confirmar un movimiento + actualizar MSI + registrar evento en una sola transacción.                                                                                                                                                             |
| **Result**                        | Errores esperados como valores (`Result<Ok, DomainError>`), no excepciones; los controladores los traducen a respuestas HTTP.                                                                                                                    |

### 15.3 Componentes reutilizables (design system)

```
tokens → primitivas → componentes → patrones → features → pantallas
```

| Nivel       | Ejemplos                                                                                                                           | Regla                                                                  |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Tokens      | color, tipografía, espacio, radio, sombra, movimiento (claro y oscuro)                                                             | Único lugar con valores; prohibido escribir colores o tamaños sueltos. |
| Primitivas  | `Box`, `Stack`, `Text`, `Icon`, `Pressable`, `Surface`                                                                             | Sin lógica; aceptan variantes tipadas.                                 |
| Componentes | `Button`, `Chip`, `Switch`, `SegmentedControl`, `MoneyText` (con contador), `ProgressBar`, `ProgressRing`, `Avatar`, `CardVisual`  | Reciben datos por props, nunca consultan. Variantes con props tipadas. |
| Patrones    | `ListRow`, `SectionCard`, `EmptyState`, `StatTile`, `BottomSheetForm`, `SwipeDeck`, `CardCarousel`, `NumericKeypad`, `FilterChips` | Composición de componentes; accesibles por defecto.                    |
| Features    | `InboxCard`, `GoalCard`, `CardUsageRow`, `ReceiptLineItem`                                                                         | Conocen el modelo de vista de su feature, no la infraestructura.       |
| Pantallas   | `InboxScreen`, `GoalCalculatorScreen`                                                                                              | Solo componen y conectan el view-model.                                |

Cada componente del design system tiene su historia en **Storybook** (versión web) con estados claro/oscuro, vacío, cargando y error, y prueba de accesibilidad.

### 15.4 Reglas de código limpio

- TypeScript `strict`, sin `any`, sin `!` de no-nulo; tipos derivados de Zod en los bordes.
- Funciones pequeñas con una responsabilidad; máximo un nivel de abstracción por función.
- Nombres que dicen la intención (`calculateContributionPerPeriod`, no `calc`); sin abreviaturas.
- Sin números mágicos: umbrales en `rule_settings` o constantes con nombre.
- Inmutabilidad por defecto; efectos secundarios solo en infraestructura.
- Errores explícitos (`Result`), registro centralizado, mensajes de usuario en un solo catálogo de textos.
- Pruebas: dominio y parsers con cobertura alta (casos reales de bancos), casos de uso con dobles en memoria, flujos críticos con Playwright.
- Herramientas que lo vigilan en CI: Biome (lint y formato), `tsc --noEmit`, `dependency-cruiser` (fronteras entre capas), Vitest, Playwright.
- Conventional Commits; PRs pequeños; sin coautoría de Claude.
