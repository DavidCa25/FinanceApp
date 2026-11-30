import { createMiddleware } from 'hono/factory';

const BEARER_PREFIX = /^Bearer\s+/i;
const TOKEN_PATTERN = /^nido_[0-9a-f]{48}$/;

/** Extrae el token del Atajo del encabezado `Authorization: Bearer nido_…`. */
export const bearerToken = createMiddleware<{ Variables: { token: string } }>(
  async (context, next) => {
    const token = (context.req.header('Authorization') ?? '').replace(BEARER_PREFIX, '').trim();
    if (!TOKEN_PATTERN.test(token)) {
      return context.json({ error: 'INVALID_TOKEN', message: 'El atajo no está autorizado.' }, 401);
    }
    context.set('token', token);
    await next();
  },
);
