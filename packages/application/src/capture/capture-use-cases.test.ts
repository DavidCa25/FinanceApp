import { describe, expect, it } from 'vitest';
import {
  InMemoryCaptureRepository,
  InMemoryTransactionRepository,
  pesos,
} from '../testing/in-memory';
import { ConfirmInboxItem, ResolvePossibleDuplicate } from '../transactions/transaction-use-cases';
import { LearnCategoryFromCorrection, TeachMessageFormat } from './capture-use-cases';

const unrecognized = (id: string, message: string) => ({
  id,
  channel: 'notification' as const,
  source: 'Plata',
  message,
  receivedAt: new Date('2026-12-02T18:00:00Z'),
  status: 'unrecognized',
  transactionId: null,
});

describe('Enseñar este formato', () => {
  it('aprende con un ejemplo y rescata todos los avisos parecidos que esperaban', async () => {
    const capture = new InMemoryCaptureRepository();
    const transactions = new InMemoryTransactionRepository();
    capture.events.push(
      unrecognized('e1', 'Plata. Gastaste $1,250.00 - LIVERPOOL'),
      unrecognized('e2', 'Plata. Gastaste $89.50 - STARBUCKS ROMA'),
      unrecognized('e3', 'Plata. Tu estado de cuenta está listo'),
    );
    const [first] = capture.events;
    if (!first) throw new Error('sin evento');

    const result = await new TeachMessageFormat(capture, transactions).execute(first, {
      amount: '1,250.00',
      merchant: 'LIVERPOOL',
    });

    expect(result.ok && result.value.recovered).toBe(2);
    expect(capture.templates).toHaveLength(1);
    expect(transactions.items.map((t) => [t.merchant, t.amount.cents, t.status])).toEqual([
      ['LIVERPOOL', 125_000, 'pending'],
      ['STARBUCKS ROMA', 8_950, 'pending'],
    ]);
    expect(capture.events.map((event) => event.status)).toEqual([
      'processed',
      'processed',
      'unrecognized',
    ]);
  });

  it('si lo marcado no está en el aviso, explica el problema', async () => {
    const capture = new InMemoryCaptureRepository();
    const event = unrecognized('e1', 'Plata. Gastaste $10.00 - OXXO');
    const result = await new TeachMessageFormat(
      capture,
      new InMemoryTransactionRepository(),
    ).execute(event, {
      amount: '999',
    });
    expect(!result.ok && result.error.code).toBe('VALIDATION');
    expect(capture.templates).toHaveLength(0);
  });
});

describe('aprender categorías y resolver duplicados', () => {
  it('al corregir la categoría en la bandeja, el comercio queda aprendido', async () => {
    const capture = new InMemoryCaptureRepository();
    const transactions = new InMemoryTransactionRepository();
    await transactions.create({
      kind: 'expense',
      amount: pesos(45),
      occurredAt: new Date(),
      merchant: 'OXXO Reforma',
      categoryId: 'small-spend',
      accountId: null,
      note: null,
      status: 'pending',
      split: 'personal',
      visibility: 'shared',
      source: 'notification',
    });
    const id = transactions.items[0]?.id ?? '';
    await new ConfirmInboxItem(transactions, new LearnCategoryFromCorrection(capture)).execute(id, {
      categoryId: 'groceries',
    });
    expect(capture.categories).toEqual([{ merchantKey: 'oxxo reforma', categoryId: 'groceries' }]);
    expect(transactions.items[0]?.status).toBe('confirmed');
  });

  it('«es el mismo cargo» lo descarta', async () => {
    const transactions = new InMemoryTransactionRepository();
    const created = await transactions.create({
      kind: 'expense',
      amount: pesos(850),
      occurredAt: new Date(),
      merchant: 'Google',
      categoryId: null,
      accountId: null,
      note: null,
      status: 'pending',
      split: 'personal',
      visibility: 'shared',
      source: 'email',
    });
    const id = created.ok ? created.value.id : '';
    await new ResolvePossibleDuplicate(transactions).execute(id, true);
    expect(transactions.items[0]?.status).toBe('discarded');
  });
});
