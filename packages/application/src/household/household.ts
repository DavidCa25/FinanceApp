import type { DomainError, Result } from '@nido/domain';
import type { DataError } from '../shared/errors';

export type SplitPreference = 'proportional' | 'equal';

export interface HouseholdMember {
  readonly userId: string;
  readonly displayName: string;
  readonly avatarUrl?: string;
  readonly role: 'owner' | 'member';
}

export interface Household {
  readonly id: string;
  readonly name: string;
  readonly defaultSplit: SplitPreference;
  readonly members: readonly HouseholdMember[];
}

export interface HouseholdInvite {
  readonly code: string;
  readonly expiresAt: Date;
}

export type HouseholdErrorCode =
  | 'ALREADY_IN_HOUSEHOLD'
  | 'INVALID_INVITE'
  | 'HOUSEHOLD_FULL'
  | 'HOUSEHOLD_NOT_EMPTY'
  | 'NOT_IN_HOUSEHOLD';
export type HouseholdError = DomainError<HouseholdErrorCode> | DataError;

export interface HouseholdRepository {
  findMine(): Promise<Result<Household | null, DataError>>;
  create(name: string): Promise<Result<string, HouseholdError>>;
  rename(name: string): Promise<Result<void, DataError>>;
  createInvite(): Promise<Result<HouseholdInvite, HouseholdError>>;
  join(code: string): Promise<Result<string, HouseholdError>>;
  /**
   * Se une al hogar del código llevando todo lo de su hogar actual (si está sola o solo en él);
   * el hogar actual desaparece. Sin hogar, equivale a `join`.
   */
  moveToHousehold(code: string): Promise<Result<string, HouseholdError>>;
}

export const MAX_HOUSEHOLD_MEMBERS = 2;
