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
2. **Google:**
   1. En [Google Cloud Console](https://console.cloud.google.com/) crea un proyecto › APIs y servicios › Pantalla de consentimiento OAuth (tipo Externo, nombre «Nido»).
   2. Credenciales › Crear credenciales › ID de cliente de OAuth › Aplicación web.
   3. En «URI de redireccionamiento autorizados» agrega: `https://wdhewkenbcjpesfvdebz.supabase.co/auth/v1/callback`.
   4. Copia el ID y el secreto del cliente a Supabase › Authentication › Sign In / Providers › Google y actívalo.
3. **URLs permitidas:** en Supabase › Authentication › URL Configuration:
   - Site URL: la URL de Cloudflare (ej. `https://nido.<tu-subdominio>.workers.dev`).
   - Redirect URLs: esa misma URL y `http://localhost:8081`.

## Publicar en Cloudflare (Workers, archivos estáticos)

Compute › Workers & Pages › Crear › Importar repositorio › `FinanceApp`. La configuración vive en `wrangler.jsonc`.

| Campo                    | Valor                                                                                                                                  |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Project name             | `nido`                                                                                                                                 |
| Build command            | `pnpm build:web`                                                                                                                       |
| Deploy command           | `npx wrangler deploy`                                                                                                                  |
| Path (Advanced settings) | vacío (raíz del repo)                                                                                                                  |
| Variables de build       | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_SITE_URL` (la URL `*.workers.dev`), `NODE_VERSION=22` |

La rama de producción es `main`. Con «Preview builds» activado, cada rama recibe su propia URL para probar en el iPhone antes de fusionar.

## Instalar en el iPhone

Abre la URL en Safari › Compartir › **Agregar a pantalla de inicio**.

## Atajo de Apple Pay

1. En Nido: Más › Atajo de Apple Pay › **Crear token** y cópialo (solo se muestra una vez).
2. En la app Atajos del iPhone: Automatización › Nueva › **Transacción** (Wallet) › elige tus tarjetas › Ejecutar inmediatamente.
3. Acción **Obtener contenido de URL** hacia la dirección que muestra Nido, método `POST`, encabezado `Authorization: Bearer <token>` y cuerpo JSON con `amount` (Importe), `merchant` (Comerciante) y `card` (Tarjeta).
4. Cada pago aparece en la Bandeja como pendiente; solo lo confirmas.
