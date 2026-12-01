import {
  type CategoryId,
  type Debt,
  err,
  isCustomCategoryId,
  loanStatus,
  Money,
  ok,
  type PayoffPlan,
  planDebtPayoff,
  type Result,
} from '@nido/domain';
import type { Account, AccountInput, AccountRepository } from '../accounts/account';
import type { LoanRepository } from '../couple/couple';
import type { Clock } from '../shared/clock';
import { type DataError, validationError } from '../shared/errors';
import type {
  Category,
  CategoryRepository,
  NewCategory,
  Transaction,
  TransactionRepository,
} from '../transactions/transaction';
import type { RecordQuickEntry } from '../transactions/transaction-use-cases';
import type {
  AccountLifecycle,
  CardImageStorage,
  OfflineQueue,
  QueuedEntry,
  ReceiptStorage,
} from './closing';

const MILLISECONDS_PER_DAY = 86_400_000;
const CREDIT_LOOKBACK_DAYS = 60;
const HISTORY_LIMIT = 5000;
const NETWORK = 'NETWORK';

// ----------------------------------------------------------------- Categorías propias

/**
 * Crea una categoría propia o corrige una existente (con `id`): nombre único en el hogar
 * y solo las propias se pueden cambiar (el catálogo general es de todos).
 */
export class CreateCategory {
  constructor(private readonly categories: CategoryRepository) {}

  async execute(input: NewCategory, id?: CategoryId): Promise<Result<Category, DataError>> {
    const name = input.name.trim();
    if (!name) return err(validationError('Ponle nombre a la categoría.'));
    if (id && !isCustomCategoryId(id))
      return err(validationError('Solo se pueden cambiar sus categorías propias.'));
    const existing = await this.categories.list();
    if (!existing.ok) return existing;
    const taken = existing.value.some(
      (category) => category.id !== id && category.name.toLowerCase() === name.toLowerCase(),
    );
    if (taken) return err(validationError('Ya tienen una categoría con ese nombre.'));
    const clean = { ...input, name };
    return id ? this.categories.update(id, clean) : this.categories.create(clean);
  }
}

export class RemoveCategory {
  constructor(private readonly categories: CategoryRepository) {}
  execute(category: Category): Promise<Result<void, DataError>> {
    if (!category.custom)
      return Promise.resolve(err(validationError('Las categorías del catálogo no se borran.')));
    return this.categories.remove(category.id);
  }
}

// ----------------------------------------------------------------- Plan para salir de deudas

export interface DebtPlanOverview {
  readonly debts: readonly Debt[];
  readonly avalanche: PayoffPlan | null;
  readonly snowball: PayoffPlan | null;
}

/** Deudas reales (tarjetas con su tasa y lo que deben a otras personas) y cuándo se liquidan. */
export class GetDebtPlan {
  constructor(
    private readonly deps: {
      readonly accounts: AccountRepository;
      readonly transactions: TransactionRepository;
      readonly loans: LoanRepository;
      readonly clock: Clock;
    },
  ) {}

  async execute(monthlyPayment: Money): Promise<Result<DebtPlanOverview, DataError>> {
    const now = this.deps.clock.now();
    const since = new Date(now.getTime() - CREDIT_LOOKBACK_DAYS * MILLISECONDS_PER_DAY);
    const [accounts, transactions, loans] = await Promise.all([
      this.deps.accounts.list(),
      this.deps.transactions.list({ from: since, limit: HISTORY_LIMIT }),
      this.deps.loans.list(),
    ]);
    if (!accounts.ok) return accounts;
    if (!transactions.ok) return transactions;
    if (!loans.ok) return loans;
    const active = transactions.value.filter((transaction) => transaction.status !== 'discarded');
    const balanceOf = (accountId: string) =>
      active.reduce((sum, transaction) => {
        if (transaction.accountId === accountId && transaction.kind !== 'refund')
          return sum.add(transaction.amount);
        if (transaction.accountId === accountId) return sum.subtract(transaction.amount);
        if (transaction.kind === 'transfer' && transaction.transferAccountId === accountId)
          return sum.subtract(transaction.amount);
        return sum;
      }, Money.zero());
    const today = this.deps.clock.today();
    const debts: Debt[] = [
      ...accounts.value
        .filter((account) => account.kind === 'credit')
        .map((account) => ({
          id: account.id,
          name: account.name,
          balance: balanceOf(account.id),
          annualRatePercent: account.annualRatePercent ?? 0,
        })),
      ...loans.value
        .filter((loan) => loan.direction === 'borrowed')
        .map((loan) => ({
          id: loan.id,
          name: loan.counterparty,
          balance: loanStatus(loan, today).outstanding,
          annualRatePercent: 0,
        })),
    ].filter((debt) => debt.balance.cents > 0);
    return ok({
      debts,
      avalanche: planDebtPayoff(debts, monthlyPayment, 'avalanche'),
      snowball: planDebtPayoff(debts, monthlyPayment, 'snowball'),
    });
  }
}

// ----------------------------------------------------------------- Exportar y borrar la cuenta

const CSV_HEADER = ['fecha', 'tipo', 'comercio', 'monto', 'categoria', 'estado', 'nota'];
const KIND_LABEL: Readonly<Record<Transaction['kind'], string>> = {
  expense: 'gasto',
  income: 'ingreso',
  refund: 'devolucion',
  transfer: 'transferencia',
};
const CENTS_PER_PESO = 100;

const csvCell = (value: string): string =>
  /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

/** CSV de sus movimientos (se abre en Excel o Numbers). */
export const transactionsToCsv = (
  transactions: readonly Transaction[],
  categories: readonly Category[],
): string => {
  const names = new Map(categories.map((category) => [category.id, category.name]));
  const rows = transactions.map((transaction) => [
    transaction.occurredAt.toISOString(),
    KIND_LABEL[transaction.kind],
    transaction.merchant,
    (transaction.amount.cents / CENTS_PER_PESO).toFixed(2),
    transaction.categoryId ? (names.get(transaction.categoryId) ?? transaction.categoryId) : '',
    transaction.status,
    transaction.note ?? '',
  ]);
  return [CSV_HEADER, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
};

export class ExportTransactions {
  constructor(
    private readonly transactions: TransactionRepository,
    private readonly categories: CategoryRepository,
  ) {}

  async execute(): Promise<Result<string, DataError>> {
    const [transactions, categories] = await Promise.all([
      this.transactions.list({ limit: HISTORY_LIMIT * 4 }),
      this.categories.list(),
    ]);
    if (!transactions.ok) return transactions;
    if (!categories.ok) return categories;
    return ok(transactionsToCsv(transactions.value, categories.value));
  }
}

export const DELETE_CONFIRMATION = 'BORRAR';

export class DeleteMyAccount {
  constructor(private readonly lifecycle: AccountLifecycle) {}

  execute(confirmation: string): Promise<Result<void, DataError>> {
    if (confirmation.trim().toUpperCase() !== DELETE_CONFIRMATION) {
      return Promise.resolve(
        err(validationError(`Escribe ${DELETE_CONFIRMATION} para confirmar.`)),
      );
    }
    return this.lifecycle.deleteMyAccount();
  }
}

// ----------------------------------------------------------------- Foto del ticket

/** Guarda la foto del ticket de un movimiento (reemplaza la anterior). */
export class AttachReceipt {
  constructor(
    private readonly storage: ReceiptStorage,
    private readonly transactions: TransactionRepository,
  ) {}

  async execute(
    transaction: Transaction,
    jpeg: Uint8Array,
  ): Promise<Result<Transaction, DataError>> {
    const path = await this.storage.upload(transaction.id, jpeg);
    if (!path.ok) return path;
    return this.transactions.update(transaction.id, { receiptPath: path.value });
  }
}

export class GetReceiptUrl {
  constructor(private readonly storage: ReceiptStorage) {}
  execute(path: string) {
    return this.storage.viewUrl(path);
  }
}

// ----------------------------------------------------------------- Sin internet

export type QuickEntryOutcome = { readonly status: 'saved' } | { readonly status: 'queued' };

/**
 * Registro rápido que funciona sin señal: si no hay internet, se guarda en el teléfono con su hora
 * y se sube después. Cualquier otro error se reporta normal.
 */
export class RecordQuickEntryOffline {
  constructor(
    private readonly quickEntry: RecordQuickEntry,
    private readonly queue: OfflineQueue,
    private readonly clock: Clock,
    private readonly newId: () => string,
  ) {}

  async execute(
    input: Parameters<RecordQuickEntry['execute']>[0],
  ): Promise<Result<QuickEntryOutcome, DataError>> {
    const capturedAt = this.clock.now();
    const saved = await this.quickEntry.execute({ ...input, occurredAt: capturedAt });
    if (saved.ok) return ok({ status: 'saved' });
    if (saved.error.code !== NETWORK) return saved;
    await this.queue.add({
      id: this.newId(),
      input: { ...input, occurredAt: capturedAt },
      capturedAt: capturedAt.toISOString(),
    });
    return ok({ status: 'queued' });
  }
}

/** Sube lo que se registró sin señal; se detiene si sigue sin internet. */
export class FlushOfflineQueue {
  constructor(
    private readonly quickEntry: RecordQuickEntry,
    private readonly queue: OfflineQueue,
  ) {}

  async execute(): Promise<Result<number, DataError>> {
    let uploaded = 0;
    for (const entry of await this.queue.list()) {
      const saved = await this.quickEntry.execute({
        ...entry.input,
        occurredAt: new Date(entry.capturedAt),
      });
      if (!saved.ok && saved.error.code === NETWORK) break;
      // Un error que no es de red no se arregla reintentando: se descarta para no trabar la bandeja.
      await this.queue.remove(entry.id);
      if (saved.ok) uploaded += 1;
    }
    return ok(uploaded);
  }
}

/** Lo que espera señal para subirse (para mostrar «2 por subir»). */
export class ListOfflineQueue {
  constructor(private readonly queue: OfflineQueue) {}
  execute(): Promise<QueuedEntry[]> {
    return this.queue.list();
  }
}

// ----------------------------------------------------------------- Foto de la tarjeta

const withoutPhoto = (account: Account): AccountInput => {
  const { id: _id, ownerId: _owner, cardImagePath: _photo, ...input } = account;
  return input;
};

/** Usa la foto de la tarjeta real como su diseño. */
export class SetCardPhoto {
  constructor(
    private readonly storage: CardImageStorage,
    private readonly accounts: AccountRepository,
  ) {}

  async execute(account: Account, jpeg: Uint8Array): Promise<Result<Account, DataError>> {
    const path = await this.storage.upload(account.id, jpeg);
    if (!path.ok) return path;
    return this.accounts.update(account.id, {
      ...withoutPhoto(account),
      cardImagePath: path.value,
    });
  }
}

/** Quita la foto: la tarjeta vuelve al estilo ilustrado de su banco. */
export class RemoveCardPhoto {
  constructor(
    private readonly storage: CardImageStorage,
    private readonly accounts: AccountRepository,
  ) {}

  async execute(account: Account): Promise<Result<Account, DataError>> {
    if (account.cardImagePath) {
      const removed = await this.storage.remove(account.cardImagePath);
      if (!removed.ok) return removed;
    }
    return this.accounts.update(account.id, withoutPhoto(account));
  }
}

export class GetCardImageUrl {
  constructor(private readonly storage: CardImageStorage) {}
  execute(path: string) {
    return this.storage.viewUrl(path);
  }
}
