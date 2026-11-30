# Reglas del proyecto

## Git

- **Nunca** agregar a Claude como coautor: nada de `Co-Authored-By`, `Claude-Session` ni "Generated with Claude Code" en commits, PRs, issues o comentarios.
- Commits con Conventional Commits en español (`feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:`), con autor David Casillas y sin firma de Claude.
- **Jamás** trabajar ni hacer commit/push en `main`, ni en ramas automáticas `claude/*`.
- **Una sola rama por etapa de trabajo** (ej. una fase completa), con todos sus cambios, para hacer la menor cantidad de PRs. No crear una rama por cada cambio.
- El nombre de la rama explica qué hace: `feature/…`, `fix/…`, `refactor/…`, `docs/…`, `chore/…` + descripción en kebab-case (ej. `feature/base-del-proyecto`).
- Los cambios llegan a `main` solo por Pull Request, que fusiona el equipo.
- Nunca subir `.env` ni llaves secretas; solo `.env.example` sin valores.

## Arquitectura y código

- La arquitectura debe ser lo más limpia posible: capas de Clean Architecture / hexagonal (ver `docs/ARQUITECTURA.md`, sección 15). La regla de dependencias apunta siempre hacia el dominio.
- Usar patrones de diseño donde aporten (Repository, Adapter, Strategy, Chain of Responsibility, Specification, Factory, Value Object, eventos de dominio), no por decorar.
- Componentes **siempre reutilizables**: tokens → primitivas → componentes → patrones → features → pantallas. Las pantallas solo componen; no contienen lógica de negocio ni estilos sueltos.
- Clean code en todo: nombres claros, funciones pequeñas con una responsabilidad, SOLID, sin números mágicos, sin `any`, TypeScript estricto, errores manejados de forma explícita.
- Identificadores de código en inglés; textos de la interfaz y documentación en español.
- Toda lógica financiera vive en `packages/domain` como funciones puras con pruebas.
- Antes de terminar una tarea: `pnpm check` en verde (lint, tipos, pruebas y fronteras entre capas) y `pnpm build:web` compilando.
- Paquetes de Expo: instalarlos con `npx expo install` (versiones compatibles con el SDK) desde `apps/mobile`.

## Producto

- Público: parejas en México que cobran por periodos configurables (por defecto 15 y último).
- Costo $0: solo servicios con plan gratis.
- Lo menos formulario posible: la captura llega sola a la bandeja; el usuario solo confirma.
