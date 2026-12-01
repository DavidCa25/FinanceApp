import { type ChargeFingerprint, Money, ok } from '@nido/domain';
import { describe, expect, it } from 'vitest';
import { FixedClock } from '../testing/in-memory';
import {
  type CapturedChargeDraft,
  CapturePipeline,
  type CapturePorts,
  type DetectedInstallmentDraft,
  type RawEventRecord,
  type StoredTemplate,
} from './capture-pipeline';

const TOKEN = 'nido_valido';

const buildPorts = (
  options: { templates?: StoredTemplate[]; existing?: ChargeFingerprint[] } = {},
) => {
  const drafts: CapturedChargeDraft[] = [];
  const events: RawEventRecord[] = [];
  const installments: DetectedInstallmentDraft[] = [];
  const ports: CapturePorts = {
    hashToken: async (token) => `hash:${token}`,
    findTokenOwner: async (hash) =>
      ok(hash === `hash:${TOKEN}` ? { tokenId: 't1', userId: 'u1', householdId: 'h1' } : null),
    markTokenUsed: async () => undefined,
    clock: new FixedClock('2026-12-02T12:00:00-06:00'),
    learnedTemplates: async () => ok(options.templates ?? []),
    learnedCategories: async () =>
      ok([{ merchantKey: 'liverpool insurgentes', categoryId: 'gifts' }]),
    findAccountByLast4: async (_household, _user, last4) =>
      ok(
        last4 === '8507'
          ? { id: 'acc-stori', isCredit: true }
          : last4 === '1111'
            ? { id: 'acc-nomina', isCredit: false }
            : null,
      ),
    recentCharges: async () => ok(options.existing ?? []),
    createCapturedCharge: async (draft) => {
      drafts.push(draft);
      return ok(`tx-${drafts.length}`);
    },
    saveRawEvent: async (event) => {
      events.push(event);
      return ok(undefined);
    },
    saveDetectedInstallments: async (_household, _user, items) => {
      installments.push(...items);
      return ok(items.length);
    },
  };
  return { pipeline: new CapturePipeline(ports), drafts, events, installments };
};

describe('captura de avisos del banco', () => {
  it('una notificación reconocida queda pendiente con tarjeta y categoría', async () => {
    const { pipeline, drafts, events } = buildPorts();
    const result = await pipeline.ingestMessage(TOKEN, {
      channel: 'notification',
      source: 'Stori',
      title: 'Compra',
      body: 'Compra por $850.00 en PAYU *GOOGLE CLOUD con tu tarjeta terminación 8507',
    });
    expect(result.ok && result.value.status).toBe('pending');
    expect(drafts[0]).toMatchObject({
      accountId: 'acc-stori',
      cardLast4: '8507',
      merchant: 'PAYU *GOOGLE CLOUD',
      source: 'notification',
      kind: 'expense',
    });
    expect(events[0]).toMatchObject({
      status: 'processed',
      transactionId: 'tx-1',
      source: 'Stori',
    });
  });

  it('lo que no entiende se guarda como no reconocido para enseñarle el formato', async () => {
    const { pipeline, drafts, events } = buildPorts();
    const result = await pipeline.ingestMessage(TOKEN, {
      channel: 'notification',
      source: 'Plata',
      body: 'Tu estado de cuenta está listo',
    });
    expect(result.ok && result.value.status).toBe('unrecognized');
    expect(drafts).toHaveLength(0);
    expect(events[0]).toMatchObject({
      status: 'unrecognized',
      message: 'Tu estado de cuenta está listo',
    });
  });

  it('usa los formatos que el hogar ya enseñó y sus categorías aprendidas', async () => {
    const { pipeline, drafts } = buildPorts({
      templates: [
        {
          id: 'p1',
          channel: 'notification',
          source: 'Plata',
          pattern: String.raw`Plata\.\s*Gastaste\s*\$(?<amount>[0-9][0-9.,]*)\s*-\s*(?<merchant>.+)`,
        },
      ],
    });
    const result = await pipeline.ingestMessage(TOKEN, {
      channel: 'notification',
      title: 'Plata',
      body: 'Gastaste $1,250.00 - LIVERPOOL INSURGENTES',
    });
    expect(result.ok && result.value.status).toBe('pending');
    expect(drafts[0]).toMatchObject({ merchant: 'LIVERPOOL INSURGENTES', categoryId: 'gifts' });
  });

  it('si Apple Pay ya registró el cargo, la notificación no lo duplica', async () => {
    const amount = Money.fromPesos(850);
    if (!amount.ok) throw new Error('monto');
    const { pipeline, drafts, events } = buildPorts({
      existing: [
        {
          id: 'tx-apple',
          amount: amount.value,
          occurredAtMs: new Date('2026-12-02T17:55:00Z').getTime(),
          accountId: 'acc-stori',
          cardLast4: null,
          merchant: 'Google Cloud',
        },
      ],
    });
    const result = await pipeline.ingestMessage(TOKEN, {
      channel: 'notification',
      body: 'Compra por $850.00 en PAYU *GOOGLE CLOUD con tu tarjeta terminación 8507',
    });
    expect(result.ok && result.value).toEqual({ status: 'duplicate', transactionId: 'tx-apple' });
    expect(drafts).toHaveLength(0);
    expect(events[0]?.status).toBe('duplicate');
  });

  it('compras en otra moneda piden confirmar el monto en pesos', async () => {
    const { pipeline, drafts } = buildPorts();
    await pipeline.ingestMessage(TOKEN, {
      channel: 'notification',
      body: 'Compra aprobada por USD 2,46 en Express By Holiday Inn con la tarjeta de débito terminada en 1234',
    });
    expect(drafts[0]?.originalCurrency).toBe('USD');
  });

  it('rechaza tokens desconocidos', async () => {
    const { pipeline, events } = buildPorts();
    const result = await pipeline.ingestMessage('nido_falso', {
      channel: 'sms',
      body: 'Cargo $10',
    });
    expect(!result.ok && result.error.code).toBe('INVALID_TOKEN');
    expect(events).toHaveLength(0);
  });
});

describe('captura de listas y tickets', () => {
  it('una captura de pantalla crea un pendiente por cada movimiento', async () => {
    const { pipeline, drafts } = buildPorts();
    const result = await pipeline.ingestListing(TOKEN, {
      channel: 'screenshot',
      source: 'BBVA',
      text: 'UBER *TRIP\n-$85.40\nOXXO REFORMA\n-$45.00\nDevolución AMAZON\n+$299.00',
    });
    expect(result.ok && result.value).toEqual({ created: 3, duplicates: 0, installments: 0 });
    expect(drafts.map((draft) => [draft.merchant, draft.kind, draft.categoryId])).toEqual([
      ['UBER *TRIP', 'expense', 'transport'],
      ['OXXO REFORMA', 'expense', 'small-spend'],
      ['Devolución AMAZON', 'refund', null],
    ]);
  });

  it('un ticket registra el total con fecha', async () => {
    const { pipeline, drafts } = buildPorts();
    const result = await pipeline.ingestReceipt(TOKEN, {
      text: 'FARMACIA SAN PABLO\n01/12/2026\nSUBTOTAL $77.59\nTOTAL $90.00',
    });
    expect(result.ok && result.value.status).toBe('pending');
    expect(drafts[0]).toMatchObject({
      merchant: 'FARMACIA SAN PABLO',
      source: 'receipt',
      categoryId: 'health',
    });
    expect(drafts[0]?.occurredAt.toISOString()).toBe('2026-12-01T18:00:00.000Z');
  });
});

describe('transferencias y MSI', () => {
  it('el pago a la tarjeta de crédito es transferencia hacia ella, sin categoría', async () => {
    const { pipeline, drafts } = buildPorts();
    await pipeline.ingestMessage(TOKEN, {
      channel: 'notification',
      body: 'Recibimos tu pago de $5,000.00 a tu tarjeta terminación 8507',
    });
    expect(drafts[0]).toMatchObject({
      kind: 'transfer',
      accountId: null,
      transferAccountId: 'acc-stori',
      categoryId: null,
    });
  });

  it('un retiro en cajero sale de la cuenta de débito', async () => {
    const { pipeline, drafts } = buildPorts();
    await pipeline.ingestMessage(TOKEN, {
      channel: 'sms',
      body: 'Retiro en cajero por $500.00 con tu tarjeta terminación 1111',
    });
    expect(drafts[0]).toMatchObject({
      kind: 'transfer',
      accountId: 'acc-nomina',
      transferAccountId: null,
    });
  });

  it('el estado de cuenta agrega sus MSI con la fecha del primer pago', async () => {
    const { pipeline, installments } = buildPorts();
    const result = await pipeline.ingestListing(TOKEN, {
      channel: 'statement',
      text: '03/11/2026 NETFLIX.COM $299.00\n10/11/2026 PANTALLA SAMSUNG 03/12 MSI $1,000.00',
    });
    expect(result.ok && result.value).toEqual({ created: 1, duplicates: 0, installments: 1 });
    expect(installments[0]).toMatchObject({ description: 'PANTALLA SAMSUNG', months: 12 });
    expect(installments[0]?.total.cents).toBe(1_200_000);
    expect(installments[0]?.firstPayment.toISO()).toBe('2026-10-01');
  });
});
