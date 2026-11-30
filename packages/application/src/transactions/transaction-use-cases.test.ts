import { describe, expect, it } from 'vitest';
import { FixedClock, InMemoryTransactionRepository } from '../testing/in-memory';
import {
  ConfirmAllInbox,
  ConfirmInboxItem,
  DiscardInboxItem,
  ListInbox,
  RecordQuickEntry,
} from './transaction-use-cases';

const clock = new FixedClock('2026-12-06T13:40:00-06:00');

const quickEntry = (repo: InMemoryTransactionRepository, amountText: string, merchant: string) =>
  new RecordQuickEntry(repo, clock).execute({
    amountText,
    kind: 'expense',
    merchant,
    split: 'personal',
    visibility: 'shared',
  });

describe('registro rápido', () => {
  it('registra confirmado y sugiere categoría por el comercio', async () => {
    const repo = new InMemoryTransactionRepository();
    const result = await quickEntry(repo, '1,184.50', '  Superama  ');
    expect(result.ok).toBe(true);
    expect(repo.items[0]).toMatchObject({
      merchant: 'Superama',
      categoryId: 'groceries',
      status: 'confirmed',
    });
    expect(repo.items[0]?.amount.cents).toBe(118_450);
  });

  it('respeta la categoría elegida por la persona', async () => {
    const repo = new InMemoryTransactionRepository();
    await new RecordQuickEntry(repo, clock).execute({
      amountText: '89',
      kind: 'expense',
      merchant: 'Starbucks',
      categoryId: 'fun',
      split: 'personal',
      visibility: 'private',
    });
    expect(repo.items[0]?.categoryId).toBe('fun');
  });

  it('rechaza montos vacíos o en cero', async () => {
    const repo = new InMemoryTransactionRepository();
    expect((await quickEntry(repo, '', 'x')).ok).toBe(false);
    expect((await quickEntry(repo, '0', 'x')).ok).toBe(false);
    expect(repo.items).toHaveLength(0);
  });
});

describe('bandeja', () => {
  const seed = async () => {
    const repo = new InMemoryTransactionRepository();
    for (const merchant of ['Starbucks', 'Superama', 'Canva']) {
      await repo.create({
        kind: 'expense',
        amount: (await import('../testing/in-memory')).pesos(100),
        occurredAt: clock.now(),
        merchant,
        categoryId: null,
        accountId: null,
        note: null,
        status: 'pending',
        split: 'personal',
        visibility: 'shared',
        source: 'apple_pay',
      });
    }
    return repo;
  };

  it('confirma uno corrigiendo su categoría en el mismo paso', async () => {
    const repo = await seed();
    const [first] = repo.items;
    await new ConfirmInboxItem(repo).execute(first?.id ?? '', { categoryId: 'small-spend' });
    expect(repo.items[0]).toMatchObject({ status: 'confirmed', categoryId: 'small-spend' });
    const inbox = await new ListInbox(repo).execute();
    expect(inbox.ok && inbox.value).toHaveLength(2);
  });

  it('descarta y acepta todo', async () => {
    const repo = await seed();
    await new DiscardInboxItem(repo).execute(repo.items[0]?.id ?? '');
    const accepted = await new ConfirmAllInbox(repo).execute();
    expect(accepted.ok && accepted.value).toBe(2);
    expect(repo.items.map((t) => t.status)).toEqual(['discarded', 'confirmed', 'confirmed']);
  });
});
