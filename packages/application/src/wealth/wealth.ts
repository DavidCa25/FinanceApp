import type { AnnualExpense, CalendarDate, Money, Result } from '@nido/domain';
import type { DataError } from '../shared/errors';

export type AnnualExpenseInput = Omit<AnnualExpense, 'id'>;

export interface AnnualExpenseRepository {
  list(): Promise<Result<AnnualExpense[], DataError>>;
  save(input: AnnualExpenseInput, id?: string): Promise<Result<AnnualExpense, DataError>>;
  remove(id: string): Promise<Result<void, DataError>>;
}

export const INVESTMENT_KINDS = [
  'cetes',
  'afore',
  'fund',
  'stocks',
  'crypto',
  'real-estate',
  'savings',
  'other',
] as const;
export type InvestmentKind = (typeof INVESTMENT_KINDS)[number];

export interface Investment {
  readonly id: string;
  readonly ownerId: string;
  readonly name: string;
  readonly kind: InvestmentKind;
  readonly currentValue: Money;
  readonly contributed: Money | null;
  readonly visibility: 'shared' | 'private' | 'totals_only';
  readonly updatedAt: Date;
}

export type InvestmentInput = Omit<Investment, 'id' | 'ownerId' | 'updatedAt'>;

export interface InvestmentRepository {
  list(): Promise<Result<Investment[], DataError>>;
  save(input: InvestmentInput, id?: string): Promise<Result<Investment, DataError>>;
  remove(id: string): Promise<Result<void, DataError>>;
}

export interface NetWorthSnapshot {
  readonly month: CalendarDate;
  readonly assets: Money;
  readonly liabilities: Money;
}

export interface NetWorthHistoryRepository {
  list(): Promise<Result<NetWorthSnapshot[], DataError>>;
}

export interface MoneyDate {
  readonly id: string;
  readonly heldOn: CalendarDate;
  readonly agreements: string;
}

export interface MoneyDateRepository {
  list(): Promise<Result<MoneyDate[], DataError>>;
  create(agreements: string, heldOn: CalendarDate): Promise<Result<MoneyDate, DataError>>;
  update(id: string, agreements: string): Promise<Result<MoneyDate, DataError>>;
}
