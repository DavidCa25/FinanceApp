import {
  type CategoryId,
  categorizeMerchant,
  err,
  type Money,
  ok,
  parseMoneyText,
  type Result,
  type SplitMode,
} from '@nido/domain';
import type { Clock } from '../shared/clock';
import { type DataError, validationError } from '../shared/errors';
import type {
  Category,
  CategoryRepository,
  CorrectionLearner,
  Transaction,
  TransactionChanges,
  TransactionFilter,
  TransactionKind,
  TransactionRepository,
  TransactionVisibility,
} from './transaction';

const MAX_MERCHANT_LENGTH = 120;
const DEFAULT_LIST_LIMIT = 100;

export interface QuickEntryInput {
  /** Lo que se teclea: «350», «1,184.50». */
  readonly amountText: string;
  readonly kind: TransactionKind;
  readonly merchant: string;
  readonly categoryId?: CategoryId;
  readonly accountId?: string;
  readonly split: SplitMode;
  readonly visibility: TransactionVisibility;
  readonly note?: string;
  /** Transferencia: cuenta a la que va el dinero (ej. pagar la tarjeta desde débito). */
  readonly transferAccountId?: string;
  readonly projectId?: string;
  /** Hora real del gasto (si se capturó sin internet y se sube después). */
  readonly occurredAt?: Date;
}

const parsePositiveAmount = (text: string): Result<Money, DataError> => {
  const amount = parseMoneyText(text);
  if (!amount.ok || amount.value.cents <= 0)
    return err(validationError('Escribe un monto mayor a cero.'));
  return ok(amount.value);
};

/**
 * Registro rápido: monto + comercio y listo. Si no se elige categoría, se sugiere por el comercio.
 * Lo que se registra a mano ya queda confirmado (no pasa por la bandeja).
 */
export class RecordQuickEntry {
  constructor(
    private readonly transactions: TransactionRepository,
    private readonly clock: Clock,
  ) {}

  async execute(input: QuickEntryInput): Promise<Result<Transaction, DataError>> {
    const amount = parsePositiveAmount(input.amountText);
    if (!amount.ok) return amount;
    if (
      input.kind === 'transfer' &&
      (!input.transferAccountId || input.transferAccountId === input.accountId)
    ) {
      return err(validationError('Elige a qué cuenta va el dinero.'));
    }
    const merchant = input.merchant.trim().slice(0, MAX_MERCHANT_LENGTH);
    const suggested =
      input.kind === 'income'
        ? 'income'
        : input.kind === 'transfer'
          ? null
          : categorizeMerchant(merchant);

    return this.transactions.create({
      kind: input.kind,
      amount: amount.value,
      occurredAt: input.occurredAt ?? this.clock.now(),
      merchant,
      categoryId: input.kind === 'transfer' ? null : (input.categoryId ?? suggested),
      accountId: input.accountId ?? null,
      note: input.note?.trim() || null,
      status: 'confirmed',
      split: input.split,
      visibility: input.visibility,
      source: 'manual',
      ...(input.transferAccountId && input.kind === 'transfer'
        ? { transferAccountId: input.transferAccountId }
        : {}),
      ...(input.projectId ? { projectId: input.projectId } : {}),
    });
  }
}

/** Bandeja: lo que llegó solo (atajos, notificaciones…) y falta confirmar. */
export class ListInbox {
  constructor(private readonly transactions: TransactionRepository) {}

  execute(): Promise<Result<Transaction[], DataError>> {
    return this.transactions.list({ status: 'pending', limit: DEFAULT_LIST_LIMIT });
  }
}

/** Confirma un pendiente, opcionalmente corrigiéndolo en el mismo paso («Cambiar»). */
export class ConfirmInboxItem {
  constructor(
    private readonly transactions: TransactionRepository,
    private readonly learner?: CorrectionLearner,
  ) {}

  async execute(id: string, changes?: TransactionChanges): Promise<Result<void, DataError>> {
    if (changes && Object.keys(changes).length > 0) {
      const updated = await this.transactions.update(id, changes);
      if (!updated.ok) return updated;
      const learned = await this.learner?.execute(updated.value.merchant, changes);
      if (learned && !learned.ok) return learned;
    }
    return this.transactions.setStatus([id], 'confirmed');
  }
}

/** Respuesta a «¿duplicado?»: si es el mismo cargo se descarta; si no, se quita la marca. */
export class ResolvePossibleDuplicate {
  constructor(private readonly transactions: TransactionRepository) {}

  execute(id: string, isSameCharge: boolean): Promise<Result<void, DataError>> {
    return isSameCharge
      ? this.transactions.setStatus([id], 'discarded')
      : this.transactions.clearDuplicateFlag(id);
  }
}

export class ConfirmAllInbox {
  constructor(private readonly transactions: TransactionRepository) {}

  async execute(): Promise<Result<number, DataError>> {
    const pending = await this.transactions.list({ status: 'pending', limit: DEFAULT_LIST_LIMIT });
    if (!pending.ok) return pending;
    const ids = pending.value.map((transaction) => transaction.id);
    if (ids.length === 0) return ok(0);
    const result = await this.transactions.setStatus(ids, 'confirmed');
    return result.ok ? ok(ids.length) : result;
  }
}

export class DiscardInboxItem {
  constructor(private readonly transactions: TransactionRepository) {}

  execute(id: string): Promise<Result<void, DataError>> {
    return this.transactions.setStatus([id], 'discarded');
  }
}

export class ListTransactions {
  constructor(private readonly transactions: TransactionRepository) {}

  execute(
    filter: Omit<TransactionFilter, 'status'> = {},
  ): Promise<Result<Transaction[], DataError>> {
    return this.transactions.list({ limit: DEFAULT_LIST_LIMIT, ...filter, status: 'confirmed' });
  }
}

export class GetTransaction {
  constructor(private readonly transactions: TransactionRepository) {}

  execute(id: string): Promise<Result<Transaction, DataError>> {
    return this.transactions.findById(id);
  }
}

export class UpdateTransaction {
  constructor(
    private readonly transactions: TransactionRepository,
    private readonly learner?: CorrectionLearner,
  ) {}

  async execute(id: string, changes: TransactionChanges): Promise<Result<Transaction, DataError>> {
    if (changes.amount && changes.amount.cents <= 0) {
      return err(validationError('El monto debe ser mayor a cero.'));
    }
    const updated = await this.transactions.update(id, changes);
    if (!updated.ok || !this.learner) return updated;
    const learned = await this.learner.execute(updated.value.merchant, changes);
    return learned.ok ? updated : learned;
  }
}

export class ListCategories {
  constructor(private readonly categories: CategoryRepository) {}

  execute(): Promise<Result<Category[], DataError>> {
    return this.categories.list();
  }
}
