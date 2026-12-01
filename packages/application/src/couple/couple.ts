import type { CalendarDate, LoanPayment, Money, Result } from '@nido/domain';
import type { DataError } from '../shared/errors';

export interface SettlementRecord {
  readonly id: string;
  readonly fromUser: string;
  readonly toUser: string;
  readonly amount: Money;
  readonly paidOn: CalendarDate;
  /** Quién lo registró: solo esa persona puede borrarlo. */
  readonly createdBy: string;
}

export type SettlementInput = Omit<SettlementRecord, 'id' | 'createdBy'>;

export interface SettlementRepository {
  list(): Promise<Result<SettlementRecord[], DataError>>;
  create(input: SettlementInput): Promise<Result<SettlementRecord, DataError>>;
  remove(id: string): Promise<Result<void, DataError>>;
}

export interface LoanRecord {
  readonly id: string;
  readonly counterparty: string;
  readonly direction: 'lent' | 'borrowed';
  readonly principal: Money;
  readonly payments: readonly LoanPayment[];
  readonly dueDate: CalendarDate | null;
  readonly visibility: 'shared' | 'private';
}

export type LoanInput = Omit<LoanRecord, 'id' | 'payments'>;

export interface LoanRepository {
  list(): Promise<Result<LoanRecord[], DataError>>;
  create(input: LoanInput): Promise<Result<LoanRecord, DataError>>;
  update(id: string, input: LoanInput): Promise<Result<LoanRecord, DataError>>;
  addPayment(loanId: string, amount: Money): Promise<Result<void, DataError>>;
  removePayment(paymentId: string): Promise<Result<void, DataError>>;
  remove(id: string): Promise<Result<void, DataError>>;
}
