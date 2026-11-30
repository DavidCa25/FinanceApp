import type { IngestApplePayPayment } from '@nido/application';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { ingestRoutes } from './routes/ingest-routes';

export interface ApiDependencies {
  readonly ingestApplePay: IngestApplePayPayment;
}

/**
 * Aplicación HTTP. Supabase monta la función en `/functions/v1/api`, y la ruta que llega
 * empieza con el nombre de la función (`/api/...`).
 */
export const createApiApp = (deps: ApiDependencies, basePath = '/api') =>
  new Hono()
    .basePath(basePath)
    .use(
      cors({
        origin: '*',
        allowHeaders: ['Authorization', 'Content-Type'],
        allowMethods: ['POST', 'GET'],
      }),
    )
    .get('/health', (context) => context.json({ status: 'ok' }))
    .route('/ingest', ingestRoutes(deps.ingestApplePay))
    .onError((error, context) => {
      console.error(error);
      return context.json({ error: 'UNKNOWN', message: 'Algo salió mal.' }, 500);
    });
