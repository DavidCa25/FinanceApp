import type { BudgetConcept, CategoryId, Money, Result, SplitMode } from '@nido/domain';
import type { DataError } from '../shared/errors';

/**
 * `refund`: devolución a una tarjeta; resta del gasto.
 * `transfer`: dinero entre cuentas propias (pagar la tarjeta, retirar efectivo, ahorrar); no es gasto.
 */
export type TransactionKind = 'expense' | 'income' | 'refund' | 'transfer';

/** ¿Cuenta como gasto? Las transferencias y los ingresos no; las devoluciones restan. */
export const spendingSign = (kind: TransactionKind): 1 | -1 | 0 =>
  kind === 'expense' ? 1 : kind === 'refund' ? -1 : 0;
export type TransactionStatus = 'pending' | 'confirmed' | 'discarded';
export type TransactionVisibility = 'shared' | 'private';
export type TransactionSource =
  | 'manual'
  | 'apple_pay'
  | 'notification'
  | 'screenshot'
  | 'sms'
  | 'email'
  | 'statement'
  | 'receipt';

export interface TransactionLocation {
  readonly latitude: number;
  readonly longitude: number;
  readonly label?: string;
}

/** Datos que trae un movimiento capturado solo (notificación, SMS, captura…). */
export interface TransactionCapture {
  readonly cardLast4: string | null;
  /** Compra en otra moneda: el monto original; el de pesos se confirma en la bandeja. */
  readonly originalAmount: { readonly cents: number; readonly currency: string } | null;
  /** Otro movimiento que parece el mismo cargo; la bandeja pregunta antes de confirmar. */
  readonly possibleDuplicateOf: string | null;
}

/** Tipos de deducción personal del SAT. */
export const DEDUCTIBLE_KINDS = [
  'medical',
  'dental',
  'education',
  'funeral',
  'donation',
  'mortgage-interest',
  'insurance',
  'retirement',
  'other',
] as const;
export type DeductibleKind = (typeof DEDUCTIBLE_KINDS)[number];

export interface Transaction {
  readonly id: string;
  readonly createdBy: string;
  readonly paidBy: string;
  readonly accountId: string | null;
  readonly kind: TransactionKind;
  readonly amount: Money;
  readonly occurredAt: Date;
  readonly merchant: string;
  readonly categoryId: CategoryId | null;
  readonly note: string | null;
  readonly status: TransactionStatus;
  readonly split: SplitMode;
  readonly visibility: TransactionVisibility;
  readonly source: TransactionSource;
  readonly location: TransactionLocation | null;
  readonly capture?: TransactionCapture;
  /** Si es deducible en la declaración anual, de qué tipo. */
  readonly deductibleKind?: DeductibleKind;
  /** Transferencia: cuenta a la que llegó el dinero. */
  readonly transferAccountId?: string;
  readonly projectId?: string;
  /** Foto del ticket guardada en Storage. */
  readonly receiptPath?: string;
}

export interface NewTransaction {
  readonly kind: TransactionKind;
  readonly amount: Money;
  readonly occurredAt: Date;
  readonly merchant: string;
  readonly categoryId: CategoryId | null;
  readonly accountId: string | null;
  readonly note: string | null;
  readonly status: TransactionStatus;
  readonly split: SplitMode;
  readonly visibility: TransactionVisibility;
  readonly source: TransactionSource;
  readonly transferAccountId?: string;
  readonly projectId?: string;
}

export type TransactionChanges = Partial<
  Pick<
    NewTransaction,
    | 'amount'
    | 'merchant'
    | 'categoryId'
    | 'accountId'
    | 'note'
    | 'split'
    | 'visibility'
    | 'occurredAt'
  >
> & {
  readonly deductibleKind?: DeductibleKind | null;
  readonly projectId?: string | null;
  readonly receiptPath?: string | null;
};

export interface TransactionFilter {
  readonly status?: TransactionStatus;
  readonly from?: Date;
  readonly to?: Date;
  readonly search?: string;
  readonly projectId?: string;
  readonly limit?: number;
}

export interface TransactionRepository {
  list(filter: TransactionFilter): Promise<Result<Transaction[], DataError>>;
  findById(id: string): Promise<Result<Transaction, DataError>>;
  create(input: NewTransaction): Promise<Result<Transaction, DataError>>;
  update(id: string, changes: TransactionChanges): Promise<Result<Transaction, DataError>>;
  setStatus(ids: readonly string[], status: TransactionStatus): Promise<Result<void, DataError>>;
  /** «Son distintos»: quita la marca de posible duplicado. */
  clearDuplicateFlag(id: string): Promise<Result<void, DataError>>;
}

/** Quien aprende de las correcciones (categoría por comercio). */
export interface CorrectionLearner {
  execute(merchant: string, changes: TransactionChanges): Promise<Result<void, DataError>>;
}

export interface Category {
  readonly id: CategoryId;
  readonly name: string;
  readonly concept: BudgetConcept;
  readonly isSmallSpend: boolean;
  /** Creada por el hogar (se puede borrar); las del catálogo general no. */
  readonly custom: boolean;
}

export interface NewCategory {
  readonly name: string;
  readonly concept: BudgetConcept;
  readonly isSmallSpend: boolean;
}

export interface CategoryRepository {
  list(): Promise<Result<Category[], DataError>>;
  create(input: NewCategory): Promise<Result<Category, DataError>>;
  update(id: CategoryId, input: NewCategory): Promise<Result<Category, DataError>>;
  remove(id: CategoryId): Promise<Result<void, DataError>>;
}
