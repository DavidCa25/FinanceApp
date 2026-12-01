import type { Money, Result } from '@nido/domain';
import type { DataError } from '../shared/errors';

export type AccountKind = 'credit' | 'debit' | 'cash' | 'other';
export type AccountVisibility = 'shared' | 'private' | 'totals_only';

export interface Account {
  readonly id: string;
  readonly ownerId: string;
  readonly kind: AccountKind;
  readonly name: string;
  readonly institution?: string;
  readonly last4?: string;
  readonly walletName?: string;
  readonly creditLimit?: Money;
  readonly statementDay?: number;
  readonly paymentDueDay?: number;
  /** Saldo actualizado a mano (débito, efectivo, ahorro). */
  readonly currentBalance?: Money;
  /** Tasa anual de la tarjeta, para ordenar deudas (avalancha). */
  readonly annualRatePercent?: number;
  readonly visibility: AccountVisibility;
}

export type AccountInput = Omit<Account, 'id' | 'ownerId'>;

export interface AccountRepository {
  list(): Promise<Result<Account[], DataError>>;
  create(input: AccountInput): Promise<Result<Account, DataError>>;
  update(id: string, input: AccountInput): Promise<Result<Account, DataError>>;
  archive(id: string): Promise<Result<void, DataError>>;
}
