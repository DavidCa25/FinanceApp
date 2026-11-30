import { describe, expect, it } from 'vitest';
import {
  FixedClock,
  InMemoryAccountRepository,
  InMemoryTransactionRepository,
  pesos,
} from '../testing/in-memory';
import { GetAccountsOverview } from './accounts-overview';

describe('resumen de tarjetas', () => {
  it('suma lo del ciclo de corte actual y marca uso alto', async () => {
    const accounts = new InMemoryAccountRepository();
    const transactions = new InMemoryTransactionRepository();
    const stori = await accounts.create({
      kind: 'credit',
      name: 'Stori',
      creditLimit: pesos(12_000),
      statementDay: 12,
      visibility: 'shared',
    });
    if (!stori.ok) throw new Error(stori.error.message);
    const charge = (
      amount: number,
      when: string,
      status: 'confirmed' | 'pending' | 'discarded' = 'confirmed',
    ) =>
      transactions.create({
        kind: 'expense',
        amount: pesos(amount),
        occurredAt: new Date(when),
        merchant: 'x',
        categoryId: null,
        accountId: stori.value.id,
        note: null,
        status,
        split: 'personal',
        visibility: 'shared',
        source: 'manual',
      });
    await charge(9_000, '2026-11-20T12:00:00');
    await charge(700, '2026-12-01T12:00:00', 'pending');
    await charge(5_000, '2026-12-02T12:00:00', 'discarded');
    await charge(3_000, '2026-11-05T12:00:00'); // ciclo anterior

    const overview = await new GetAccountsOverview(
      accounts,
      transactions,
      new FixedClock('2026-12-06T12:00:00'),
    ).execute();
    if (!overview.ok) throw new Error(overview.error.message);
    const [card] = overview.value;
    expect(card?.cycle?.start.toISO()).toBe('2026-11-13');
    expect(card?.spentThisCycle.toPesos()).toBe(9_700);
    expect(card?.usagePercent).toBe(81);
    expect(card?.highUsage).toBe(true);
  });
});
