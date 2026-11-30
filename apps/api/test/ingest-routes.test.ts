import { IngestApplePayPayment, type IngestPorts } from '@nido/application';
import { FixedClock } from '@nido/application/testing';
import { ok } from '@nido/domain';
import { describe, expect, it } from 'vitest';
import { createApiApp } from '../src/app';

const TOKEN = `nido_${'1'.repeat(48)}`;

const buildApp = () => {
  const created: unknown[] = [];
  const ports: IngestPorts = {
    hashToken: async (token) => token,
    findTokenOwner: async (hash) =>
      ok(hash === TOKEN ? { tokenId: 't', userId: 'u', householdId: 'h' } : null),
    markTokenUsed: async () => undefined,
    findAccountByWalletName: async () => ok(null),
    createPendingTransaction: async (draft) => {
      created.push(draft);
      return ok('tx-1');
    },
    saveRawEvent: async () => ok(undefined),
    clock: new FixedClock('2026-12-06T12:00:00Z'),
  };
  return { app: createApiApp({ ingestApplePay: new IngestApplePayPayment(ports) }), created };
};

const post = (
  app: ReturnType<typeof buildApp>['app'],
  body: unknown,
  token: string | null = TOKEN,
) =>
  app.request('/api/ingest/apple-pay', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

describe('POST /api/ingest/apple-pay', () => {
  it('responde 201 y deja el pago pendiente', async () => {
    const { app, created } = buildApp();
    const response = await post(app, {
      amount: '$89.00',
      merchant: 'Starbucks',
      latitude: '19.43',
      longitude: '-99.16',
    });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ transactionId: 'tx-1', status: 'pending' });
    expect(created[0]).toMatchObject({
      merchant: 'Starbucks',
      location: { latitude: 19.43, longitude: -99.16 },
    });
  });

  it('acepta el monto como número', async () => {
    const { app } = buildApp();
    expect((await post(app, { amount: 120.5, merchant: 'OXXO' })).status).toBe(201);
  });

  it('401 sin token o con un token con formato inválido', async () => {
    const { app } = buildApp();
    expect((await post(app, { amount: '1', merchant: 'x' }, null)).status).toBe(401);
    expect((await post(app, { amount: '1', merchant: 'x' }, 'abc')).status).toBe(401);
  });

  it('401 con un token que no existe', async () => {
    const { app } = buildApp();
    const response = await post(app, { amount: '1', merchant: 'x' }, `nido_${'2'.repeat(48)}`);
    expect(response.status).toBe(401);
  });

  it('422 si el cuerpo no es JSON o el monto no se entiende', async () => {
    const { app } = buildApp();
    expect((await post(app, '{roto')).status).toBe(422);
    expect((await post(app, { amount: 'gratis', merchant: 'x' })).status).toBe(422);
  });

  it('expone un health check', async () => {
    const { app } = buildApp();
    expect(await (await app.request('/api/health')).json()).toEqual({ status: 'ok' });
  });
});
