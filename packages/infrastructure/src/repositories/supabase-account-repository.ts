import type { Account, AccountInput, AccountRepository, DataError } from '@nido/application';
import { err, ok, type Result } from '@nido/domain';
import { compact, optionalMoney } from './mappers';
import { type SupabaseContext, toDataError } from './supabase-context';

export interface AccountRow {
  id: string;
  owner_id: string;
  kind: Account['kind'];
  name: string;
  institution: string | null;
  last4: string | null;
  wallet_name: string | null;
  credit_limit_cents: number | null;
  statement_day: number | null;
  payment_due_day: number | null;
  current_balance_cents: number | null;
  annual_rate_percent: number | string | null;
  card_style: string | null;
  card_image_path: string | null;
  visibility: Account['visibility'];
}

export const ACCOUNT_COLUMNS =
  'id, owner_id, kind, name, institution, last4, wallet_name, credit_limit_cents, statement_day, payment_due_day, current_balance_cents, annual_rate_percent, card_style, card_image_path, visibility';

export const toAccount = (row: AccountRow): Account =>
  compact({
    id: row.id,
    ownerId: row.owner_id,
    kind: row.kind,
    name: row.name,
    institution: row.institution ?? undefined,
    last4: row.last4 ?? undefined,
    walletName: row.wallet_name ?? undefined,
    creditLimit: optionalMoney(row.credit_limit_cents),
    statementDay: row.statement_day ?? undefined,
    paymentDueDay: row.payment_due_day ?? undefined,
    currentBalance: optionalMoney(row.current_balance_cents),
    annualRatePercent:
      row.annual_rate_percent === null ? undefined : Number(row.annual_rate_percent),
    visibility: row.visibility,
  }) as Account;

const toRow = (input: AccountInput) => ({
  kind: input.kind,
  name: input.name,
  institution: input.institution ?? null,
  last4: input.last4 ?? null,
  wallet_name: input.walletName ?? null,
  credit_limit_cents: input.creditLimit?.cents ?? null,
  statement_day: input.statementDay ?? null,
  payment_due_day: input.paymentDueDay ?? null,
  current_balance_cents: input.currentBalance?.cents ?? null,
  annual_rate_percent: input.annualRatePercent ?? null,
  card_style: input.cardStyle ?? null,
  card_image_path: input.cardImagePath ?? null,
  visibility: input.visibility,
});

export class SupabaseAccountRepository implements AccountRepository {
  constructor(private readonly context: SupabaseContext) {}

  async list(): Promise<Result<Account[], DataError>> {
    const { data, error } = await this.context.client
      .from('accounts')
      .select(ACCOUNT_COLUMNS)
      .is('archived_at', null)
      .order('created_at');
    if (error) return err(toDataError(error));
    return ok((data as AccountRow[]).map(toAccount));
  }

  async create(input: AccountInput): Promise<Result<Account, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const { data, error } = await this.context.client
      .from('accounts')
      .insert({ ...toRow(input), household_id: householdId.value })
      .select(ACCOUNT_COLUMNS)
      .single();
    if (error) return err(toDataError(error));
    return ok(toAccount(data as AccountRow));
  }

  async update(id: string, input: AccountInput): Promise<Result<Account, DataError>> {
    const { data, error } = await this.context.client
      .from('accounts')
      .update(toRow(input))
      .eq('id', id)
      .select(ACCOUNT_COLUMNS)
      .single();
    if (error) return err(toDataError(error));
    return ok(toAccount(data as AccountRow));
  }

  async archive(id: string): Promise<Result<void, DataError>> {
    const { error } = await this.context.client
      .from('accounts')
      .update({ archived_at: new Date().toISOString() })
      .eq('id', id);
    return error ? err(toDataError(error)) : ok(undefined);
  }
}
