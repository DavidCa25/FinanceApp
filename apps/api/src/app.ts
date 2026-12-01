import type { CapturePipeline, IngestApplePayPayment } from '@nido/application';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { captureRoutes } from './routes/capture-routes';
import { ingestRoutes } from './routes/ingest-routes';
import { type ServiceDependencies, serviceRoutes } from './routes/service-routes';

export interface ApiDependencies extends ServiceDependencies {
  readonly ingestApplePay: IngestApplePayPayment;
  readonly capture: CapturePipeline;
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
    .route('/ingest', captureRoutes(deps.capture))
    .route('/', serviceRoutes(deps))
    .onError((error, context) => {
      console.error(error);
      return context.json({ error: 'UNKNOWN', message: 'Algo salió mal.' }, 500);
    });
