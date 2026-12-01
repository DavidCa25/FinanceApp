import type { CapturePipeline, IngestError } from '@nido/application';
import { type Context, Hono } from 'hono';
import { z } from 'zod';
import { bearerToken } from '../middleware/bearer-token';

const MAX_TEXT = 20_000;
const MAX_LABEL = 80;

const text = z.string().trim().min(1).max(MAX_TEXT);
const label = z.string().trim().max(MAX_LABEL).optional();

/** «Cuando reciba una notificación» de la app del banco (iOS 26). */
export const notificationSchema = z.object({
  app: label,
  title: z.string().max(MAX_TEXT).optional(),
  body: text,
});
/** «Cuando reciba un mensaje» con palabras como «compra» o «cargo». */
export const smsSchema = z.object({ sender: label, message: text });
/** Correos del banco reenviados por Google Apps Script. */
export const emailSchema = z.object({
  from: label,
  subject: z.string().max(MAX_TEXT).optional(),
  body: text,
});
/** Texto de una captura de pantalla de movimientos (OCR de iOS) o de un estado de cuenta. */
export const listingSchema = z.object({ app: label, text });
/** Texto de un ticket (OCR de iOS). */
export const receiptSchema = z.object({ text });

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

type CaptureContext = Context<{ Variables: { token: string } }>;

const invalid = (context: CaptureContext) =>
  context.json({ error: 'INVALID_PAYLOAD', message: 'Falta el texto del aviso.' }, 422);

const parseBody = async <T>(context: CaptureContext, schema: z.ZodType<T>): Promise<T | null> => {
  const parsed = schema.safeParse(await context.req.json().catch(() => null));
  return parsed.success ? parsed.data : null;
};

const respond = <T>(
  context: CaptureContext,
  result: { ok: true; value: T } | { ok: false; error: IngestError },
) =>
  result.ok
    ? context.json(result.value as Record<string, unknown>, 201)
    : context.json(
        { error: result.error.code, message: result.error.message },
        statusFor(result.error),
      );

/** Rutas de los atajos que mandan texto: notificaciones, SMS, correo, capturas, estados y tickets. */
export const captureRoutes = (pipeline: CapturePipeline) =>
  new Hono<{ Variables: { token: string } }>()
    .use(bearerToken)
    .post('/notification', async (context) => {
      const body = await parseBody(context, notificationSchema);
      if (!body) return invalid(context);
      return respond(
        context,
        await pipeline.ingestMessage(context.get('token'), {
          channel: 'notification',
          body: body.body,
          ...(body.title ? { title: body.title } : {}),
          ...(body.app ? { source: body.app } : {}),
        }),
      );
    })
    .post('/sms', async (context) => {
      const body = await parseBody(context, smsSchema);
      if (!body) return invalid(context);
      return respond(
        context,
        await pipeline.ingestMessage(context.get('token'), {
          channel: 'sms',
          body: body.message,
          ...(body.sender ? { source: body.sender } : {}),
        }),
      );
    })
    .post('/email', async (context) => {
      const body = await parseBody(context, emailSchema);
      if (!body) return invalid(context);
      return respond(
        context,
        await pipeline.ingestMessage(context.get('token'), {
          channel: 'email',
          body: body.body,
          ...(body.subject ? { title: body.subject } : {}),
          ...(body.from ? { source: body.from } : {}),
        }),
      );
    })
    .post('/screenshot', async (context) => {
      const body = await parseBody(context, listingSchema);
      if (!body) return invalid(context);
      return respond(
        context,
        await pipeline.ingestListing(context.get('token'), {
          channel: 'screenshot',
          text: body.text,
          ...(body.app ? { source: body.app } : {}),
        }),
      );
    })
    .post('/statement', async (context) => {
      const body = await parseBody(context, listingSchema);
      if (!body) return invalid(context);
      return respond(
        context,
        await pipeline.ingestListing(context.get('token'), {
          channel: 'statement',
          text: body.text,
          ...(body.app ? { source: body.app } : {}),
        }),
      );
    })
    .post('/receipt', async (context) => {
      const body = await parseBody(context, receiptSchema);
      if (!body) return invalid(context);
      return respond(
        context,
        await pipeline.ingestReceipt(context.get('token'), { text: body.text }),
      );
    });
