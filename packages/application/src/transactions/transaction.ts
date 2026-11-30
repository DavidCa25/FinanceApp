import type { BudgetConcept, CategoryId, Money, Result, SplitMode } from '@nido/domain';
import type { DataError } from '../shared/errors';

export type TransactionKind = 'expense' | 'income';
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
>;

export interface TransactionFilter {
  readonly status?: TransactionStatus;
  readonly from?: Date;
  readonly to?: Date;
  readonly search?: string;
  readonly limit?: number;
}

export interface TransactionRepository {
  list(filter: TransactionFilter): Promise<Result<Transaction[], DataError>>;
  findById(id: string): Promise<Result<Transaction, DataError>>;
  create(input: NewTransaction): Promise<Result<Transaction, DataError>>;
  update(id: string, changes: TransactionChanges): Promise<Result<Transaction, DataError>>;
  setStatus(ids: readonly string[], status: TransactionStatus): Promise<Result<void, DataError>>;
}

export interface Category {
  readonly id: CategoryId;
  readonly name: string;
  readonly concept: BudgetConcept;
  readonly isSmallSpend: boolean;
}

export interface CategoryRepository {
  list(): Promise<Result<Category[], DataError>>;
}
