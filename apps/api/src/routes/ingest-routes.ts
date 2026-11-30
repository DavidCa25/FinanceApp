import type { ApplePayPayload, IngestApplePayPayment, IngestError } from '@nido/application';
import { Hono } from 'hono';
import { z } from 'zod';
import { bearerToken } from '../middleware/bearer-token';

/** Los Atajos de iOS a veces mandan números como texto: se aceptan ambos. */
const coordinate = z
  .union([z.number(), z.string().trim().min(1)])
  .pipe(z.coerce.number())
  .optional();

export const applePaySchema = z.object({
  amount: z.union([z.string(), z.number()]).transform(String),
  merchant: z.string().max(200).default(''),
  card: z.string().max(80).optional(),
  occurredAt: z.string().max(60).optional(),
  latitude: coordinate,
  longitude: coordinate,
  locationLabel: z.string().max(120).optional(),
});

const statusFor = (error: IngestError): 401 | 422 | 500 => {
  switch (error.code) {
    case 'INVALID_TOKEN':
      return 401;
    case 'INVALID_PAYLOAD':
    case 'VALIDATION':
      return 422;
    default:
      return 500;
  }
};

/** Rutas que reciben datos de los Atajos de iPhone. */
export const ingestRoutes = (ingestApplePay: IngestApplePayPayment) =>
  new Hono<{ Variables: { token: string } }>()
    .use(bearerToken)
    .post('/apple-pay', async (context) => {
      const parsed = applePaySchema.safeParse(await context.req.json().catch(() => null));
      if (!parsed.success) {
        return context.json({ error: 'INVALID_PAYLOAD', message: 'Faltan datos del pago.' }, 422);
      }
      const { amount, merchant, card, occurredAt, locationLabel, latitude, longitude } =
        parsed.data;
      const payload: ApplePayPayload = {
        amount,
        merchant,
        ...(card ? { card } : {}),
        ...(occurredAt ? { occurredAt } : {}),
        ...(locationLabel ? { locationLabel } : {}),
        ...(latitude !== undefined && longitude !== undefined ? { latitude, longitude } : {}),
      };
      const result = await ingestApplePay.execute(context.get('token'), payload);
      if (!result.ok)
        return context.json(
          { error: result.error.code, message: result.error.message },
          statusFor(result.error),
        );
      return context.json({ transactionId: result.value.transactionId, status: 'pending' }, 201);
    });
