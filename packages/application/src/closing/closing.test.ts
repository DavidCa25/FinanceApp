import { domainError, err, ok } from '@nido/domain';
import { describe, expect, it, test } from 'vitest';
import type { DataError, QueuedEntry } from '../index';
import { CreateProject, GetProjectDetail, ListProjects } from '../projects/project-use-cases';
import type { Project, ProjectRepository } from '../projects/projects';
import {
  FixedClock,
  InMemoryAccountRepository,
  InMemoryGoalRepository,
  InMemoryLoanRepository,
  InMemoryTransactionRepository,
  pesos,
  StaticCategoryRepository,
} from '../testing/in-memory';
import { RecordQuickEntry } from '../transactions/transaction-use-cases';
import {
  AttachReceipt,
  CreateCategory,
  DeleteMyAccount,
  ExportTransactions,
  FlushOfflineQueue,
  GetDebtPlan,
  RecordQuickEntryOffline,
  RemoveCategory,
} from './closing-use-cases';

const clock = new FixedClock('2026-12-08T12:00:00');

class MemoryProjects implements ProjectRepository {
  readonly items: Project[] = [];
  async list() {
    return ok([...this.items]);
  }
  async create(input: Omit<Project, 'id'>) {
    const project = { ...input, id: `p${this.items.length + 1}` };
    this.items.push(project);
    return ok(project);
  }
  async update(id: string, input: Omit<Project, 'id'>) {
    const project = { ...input, id };
    this.items.splice(
      this.items.findIndex((item) => item.id === id),
      1,
      project,
    );
    return ok(project);
  }
  async archive() {
    return ok(undefined);
  }
}

class MemoryQueue {
  readonly items: QueuedEntry[] = [];
  async list() {
    return [...this.items];
  }
  async add(entry: QueuedEntry) {
    this.items.push(entry);
  }
  async remove(id: string) {
    const index = this.items.findIndex((item) => item.id === id);
    if (index >= 0) this.items.splice(index, 1);
  }
}

describe('transferencias y proyectos', () => {
  it('pagar la tarjeta desde débito es transferencia y no suma al gasto del proyecto', async () => {
    const transactions = new InMemoryTransactionRepository();
    const projects = new MemoryProjects();
    const wybix = await new CreateProject(projects).execute({
      name: 'Wybix',
      emoji: '🐶',
      visibility: 'shared',
    });
    if (!wybix.ok) throw new Error('proyecto');
    const quick = new RecordQuickEntry(transactions, clock);
    const transfer = await quick.execute({
      amountText: '5000',
      kind: 'transfer',
      merchant: 'Pago tarjeta',
      accountId: 'debito',
      transferAccountId: 'tarjeta',
      split: 'personal',
      visibility: 'shared',
    });
    expect(transfer.ok && transfer.value).toMatchObject({
      kind: 'transfer',
      categoryId: null,
      transferAccountId: 'tarjeta',
    });
    await quick.execute({
      amountText: '350',
      kind: 'expense',
      merchant: 'Croquetas',
      projectId: wybix.value.id,
      split: 'personal',
      visibility: 'shared',
    });

    const summaries = await new ListProjects(projects, transactions, clock).execute();
    expect(summaries.ok && summaries.value[0]?.thisMonth.cents).toBe(35_000);
    const detail = await new GetProjectDetail(
      projects,
      transactions,
      new InMemoryGoalRepository(),
    ).execute(wybix.value.id);
    expect(detail.ok && detail.value.movements.map((movement) => movement.merchant)).toEqual([
      'Croquetas',
    ]);
  });

  it('una transferencia necesita cuenta destino distinta', async () => {
    const result = await new RecordQuickEntry(new InMemoryTransactionRepository(), clock).execute({
      amountText: '100',
      kind: 'transfer',
      merchant: 'x',
      accountId: 'a',
      transferAccountId: 'a',
      split: 'personal',
      visibility: 'shared',
    });
    expect(!result.ok && result.error.code).toBe('VALIDATION');
  });
});

describe('categorías propias, exportar y borrar', () => {
  it('crea y borra categorías propias; las del catálogo no se borran; exporta CSV', async () => {
    const categories = new StaticCategoryRepository();
    const created = await new CreateCategory(categories).execute({
      name: 'Juliette',
      concept: 'variable',
      isSmallSpend: false,
    });
    expect(created.ok && created.value.custom).toBe(true);
    const duplicate = await new CreateCategory(categories).execute({
      name: 'juliette',
      concept: 'fun',
      isSmallSpend: false,
    });
    expect(duplicate.ok).toBe(false);
    const builtIn = categories.categories[0];
    if (!builtIn || !created.ok) throw new Error('categorías');
    expect((await new RemoveCategory(categories).execute(builtIn)).ok).toBe(false);

    const transactions = new InMemoryTransactionRepository();
    await new RecordQuickEntry(transactions, clock).execute({
      amountText: '120.5',
      kind: 'expense',
      merchant: 'Veterinaria, "La Paz"',
      categoryId: created.value.id,
      split: 'personal',
      visibility: 'shared',
    });
    const csv = await new ExportTransactions(transactions, categories).execute();
    expect(csv.ok && csv.value.split('\n')).toEqual([
      'fecha,tipo,comercio,monto,categoria,estado,nota',
      `${new Date('2026-12-08T12:00:00').toISOString()},gasto,"Veterinaria, ""La Paz""",120.50,Juliette,confirmed,`,
    ]);
    await new RemoveCategory(categories).execute(created.value);
    expect(categories.categories.some((category) => category.custom)).toBe(false);
  });

  it('borrar la cuenta pide escribir BORRAR', async () => {
    let deleted = 0;
    const remove = new DeleteMyAccount({
      deleteMyAccount: async () => {
        deleted += 1;
        return ok(undefined);
      },
    });
    expect((await remove.execute('si')).ok).toBe(false);
    expect((await remove.execute('borrar')).ok).toBe(true);
    expect(deleted).toBe(1);
  });
});

describe('plan de deudas y foto del ticket', () => {
  it('toma tarjetas con su tasa (menos pagos) y préstamos que deben', async () => {
    const accounts = new InMemoryAccountRepository();
    const card = await accounts.create({
      kind: 'credit',
      name: 'Invex',
      visibility: 'shared',
      annualRatePercent: 70,
    });
    if (!card.ok) throw new Error('tarjeta');
    const transactions = new InMemoryTransactionRepository();
    const quick = new RecordQuickEntry(transactions, clock);
    await quick.execute({
      amountText: '10000',
      kind: 'expense',
      merchant: 'Liverpool',
      accountId: card.value.id,
      split: 'personal',
      visibility: 'shared',
    });
    await quick.execute({
      amountText: '4000',
      kind: 'transfer',
      merchant: 'Pago',
      accountId: 'debito',
      transferAccountId: card.value.id,
      split: 'personal',
      visibility: 'shared',
    });
    const loans = new InMemoryLoanRepository();
    await loans.create({
      counterparty: 'Mamá',
      direction: 'borrowed',
      principal: pesos(2_000),
      dueDate: null,
      visibility: 'shared',
    });
    const plan = await new GetDebtPlan({ accounts, transactions, loans, clock }).execute(
      pesos(2_000),
    );
    expect(plan.ok && plan.value.debts.map((debt) => [debt.name, debt.balance.cents])).toEqual([
      ['Invex', 600_000],
      ['Mamá', 200_000],
    ]);
    expect(plan.ok && plan.value.avalanche?.order[0]?.debt.name).toBe('Invex');
  });

  it('guarda la foto del ticket y la liga al movimiento', async () => {
    const transactions = new InMemoryTransactionRepository();
    const created = await new RecordQuickEntry(transactions, clock).execute({
      amountText: '90',
      kind: 'expense',
      merchant: 'Farmacia',
      split: 'personal',
      visibility: 'shared',
    });
    if (!created.ok) throw new Error('mov');
    const uploads: number[] = [];
    const attach = new AttachReceipt(
      {
        upload: async (id, jpeg) => {
          uploads.push(jpeg.length);
          return ok(`h1/${id}.jpg`);
        },
        viewUrl: async (path) => ok(`https://storage/${path}`),
        remove: async () => ok(undefined),
      },
      transactions,
    );
    const updated = await attach.execute(created.value, new Uint8Array([1, 2, 3]));
    expect(updated.ok && updated.value.receiptPath).toBe(`h1/${created.value.id}.jpg`);
    expect(uploads).toEqual([3]);
  });
});

describe('sin internet', () => {
  it('sin señal se guarda en el teléfono con su hora y se sube después', async () => {
    const transactions = new InMemoryTransactionRepository();
    let online = false;
    const original = transactions.create.bind(transactions);
    transactions.create = async (input) =>
      online ? original(input) : err<DataError>(domainError('NETWORK', 'Sin conexión.'));
    const queue = new MemoryQueue();
    const quick = new RecordQuickEntry(transactions, clock);
    const offline = new RecordQuickEntryOffline(quick, queue, clock, () => 'q1');
    const result = await offline.execute({
      amountText: '45',
      kind: 'expense',
      merchant: 'Metro',
      split: 'personal',
      visibility: 'shared',
    });
    expect(result.ok && result.value).toEqual({ status: 'queued' });
    expect(queue.items).toHaveLength(1);

    online = true;
    const flushed = await new FlushOfflineQueue(quick, queue).execute();
    expect(flushed.ok && flushed.value).toBe(1);
    expect(queue.items).toHaveLength(0);
    expect(transactions.items[0]?.occurredAt.toISOString()).toBe(
      new Date('2026-12-08T12:00:00').toISOString(),
    );
  });
});

describe('corregir categorías propias', () => {
  test('renombra y cambia el concepto de una categoría propia', async () => {
    const categories = new StaticCategoryRepository();
    const created = await new CreateCategory(categories).execute({
      name: 'Juliette',
      concept: 'variable',
      isSmallSpend: false,
    });
    if (!created.ok) throw new Error('seed');
    const updated = await new CreateCategory(categories).execute(
      { name: 'Juliette (perrita)', concept: 'fixed', isSmallSpend: false },
      created.value.id,
    );
    expect(updated.ok && updated.value).toMatchObject({
      name: 'Juliette (perrita)',
      concept: 'fixed',
    });
  });

  test('no deja cambiar el catálogo general', async () => {
    const categories = new StaticCategoryRepository();
    const result = await new CreateCategory(categories).execute(
      { name: 'Súper', concept: 'fixed', isSmallSpend: false },
      'groceries',
    );
    expect(result.ok).toBe(false);
  });
});
