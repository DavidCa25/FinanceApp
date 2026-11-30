import { ok } from '@nido/domain';
import { describe, expect, it } from 'vitest';
import { FixedClock } from '../testing/in-memory';
import {
  IngestApplePayPayment,
  type IngestPorts,
  type PendingTransactionDraft,
} from './ingest-apple-pay';

const VALID_TOKEN = 'nido_valido';

const buildPorts = () => {
  const drafts: PendingTransactionDraft[] = [];
  const rawEvents: Array<{ transactionId: string | null; error: string | null }> = [];
  const usedTokens: string[] = [];
  const ports: IngestPorts = {
    hashToken: async (token) => `hash:${token}`,
    findTokenOwner: async (hash) =>
      ok(
        hash === `hash:${VALID_TOKEN}` ? { tokenId: 't1', userId: 'u1', householdId: 'h1' } : null,
      ),
    markTokenUsed: async (tokenId) => {
      usedTokens.push(tokenId);
    },
    findAccountByWalletName: async (_household, _owner, card) =>
      ok(card === 'BBVA Azul' ? 'acc-bbva' : null),
    createPendingTransaction: async (draft) => {
      drafts.push(draft);
      return ok(`tx-${drafts.length}`);
    },
    saveRawEvent: async (event) => {
      rawEvents.push({ transactionId: event.transactionId, error: event.error });
      return ok(undefined);
    },
    clock: new FixedClock('2026-12-06T09:12:00-06:00'),
  };
  return { ports, drafts, rawEvents, usedTokens };
};

describe('ingesta de Apple Pay', () => {
  it('deja el pago pendiente en la bandeja con tarjeta, categoría y ubicación', async () => {
    const { ports, drafts, rawEvents, usedTokens } = buildPorts();
    const result = await new IngestApplePayPayment(ports).execute(VALID_TOKEN, {
      amount: '$89.00',
      merchant: 'STARBUCKS RFMA',
      card: 'BBVA Azul',
      latitude: 19.43,
      longitude: -99.16,
      locationLabel: 'Juárez, CDMX',
    });
    expect(result.ok && result.value.transactionId).toBe('tx-1');
    expect(drafts[0]).toMatchObject({
      accountId: 'acc-bbva',
      categoryId: 'small-spend',
      householdId: 'h1',
      userId: 'u1',
    });
    expect(drafts[0]?.amount.cents).toBe(8_900);
    expect(drafts[0]?.location).toEqual({
      latitude: 19.43,
      longitude: -99.16,
      label: 'Juárez, CDMX',
    });
    expect(rawEvents).toEqual([{ transactionId: 'tx-1', error: null }]);
    expect(usedTokens).toEqual(['t1']);
  });

  it('rechaza tokens desconocidos sin guardar nada', async () => {
    const { ports, drafts, rawEvents } = buildPorts();
    const result = await new IngestApplePayPayment(ports).execute('nido_falso', {
      amount: '$10',
      merchant: 'x',
    });
    expect(!result.ok && result.error.code).toBe('INVALID_TOKEN');
    expect(drafts).toHaveLength(0);
    expect(rawEvents).toHaveLength(0);
  });

  it('guarda el evento crudo aunque el monto no se entienda', async () => {
    const { ports, drafts, rawEvents } = buildPorts();
    const result = await new IngestApplePayPayment(ports).execute(VALID_TOKEN, {
      amount: 'gratis',
      merchant: 'x',
    });
    expect(!result.ok && result.error.code).toBe('INVALID_PAYLOAD');
    expect(drafts).toHaveLength(0);
    expect(rawEvents[0]?.error).toContain('gratis');
  });

  it('usa un nombre genérico si el comercio viene vacío y la hora de llegada si no trae fecha', async () => {
    const { ports, drafts } = buildPorts();
    await new IngestApplePayPayment(ports).execute(VALID_TOKEN, {
      amount: '120',
      merchant: '   ',
      occurredAt: 'ayer',
    });
    expect(drafts[0]?.merchant).toBe('Compra con Apple Pay');
    expect(drafts[0]?.occurredAt.toISOString()).toBe('2026-12-06T15:12:00.000Z');
    expect(drafts[0]?.accountId).toBeNull();
  });
});
