# Nido

Finanzas en pareja, sin formularios. PWA hecha con Expo (React Native + web), Supabase y una arquitectura limpia por capas.

- Arquitectura: [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md)
- Reglas del proyecto: [`CLAUDE.md`](CLAUDE.md)

## Estructura

```
apps/mobile            App Expo (web/PWA hoy; iOS/Android después)
packages/domain        Reglas de negocio puras (dinero, calendario de pagos…)
packages/application   Casos de uso y puertos (interfaces)
packages/infrastructure Adaptadores (Supabase…)
packages/ui            Design system: tokens, tema claro/oscuro, componentes
supabase/migrations    Esquema de base de datos y políticas RLS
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

Incluye lint y formato (Biome), tipos, pruebas (Vitest) y fronteras entre capas (dependency-cruiser).

## Configurar Supabase (una sola vez)

1. **Base de datos:** en Supabase › SQL Editor, ejecuta en orden los archivos de `supabase/migrations/`.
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
