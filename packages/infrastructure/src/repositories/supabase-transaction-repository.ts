import type {
  Category,
  CategoryRepository,
  DataError,
  DeductibleKind,
  NewTransaction,
  Transaction,
  TransactionCapture,
  TransactionChanges,
  TransactionFilter,
  TransactionRepository,
  TransactionStatus,
} from '@nido/application';
import {
  type BudgetConcept,
  type CategoryId,
  err,
  isCategoryId,
  ok,
  type Result,
  type SplitMode,
} from '@nido/domain';
import { moneyFromCents } from './mappers';
import { type SupabaseContext, toDataError } from './supabase-context';

interface TransactionRow {
  id: string;
  created_by: string;
  paid_by: string;
  account_id: string | null;
  kind: Transaction['kind'];
  amount_cents: number;
  occurred_at: string;
  merchant: string;
  category_id: string | null;
  note: string | null;
  status: TransactionStatus;
  split: SplitMode;
  visibility: Transaction['visibility'];
  source: Transaction['source'];
  location_lat: number | null;
  location_lng: number | null;
  location_label: string | null;
  card_last4: string | null;
  original_amount_cents: number | null;
  original_currency: string | null;
  possible_duplicate_of: string | null;
  deductible_kind: DeductibleKind | null;
}

const COLUMNS =
  'id, created_by, paid_by, account_id, kind, amount_cents, occurred_at, merchant, category_id, note, status, split, visibility, source, location_lat, location_lng, location_label, card_last4, original_amount_cents, original_currency, possible_duplicate_of, deductible_kind';

const MANUAL_SOURCE = 'manual';

/** Los movimientos capturados solos traen datos extra (tarjeta, moneda, ¿duplicado?). */
const captureOf = (row: TransactionRow): TransactionCapture => ({
  cardLast4: row.card_last4,
  originalAmount:
    row.original_amount_cents !== null && row.original_currency
      ? { cents: Number(row.original_amount_cents), currency: row.original_currency }
      : null,
  possibleDuplicateOf: row.possible_duplicate_of,
});

const toCategoryId = (value: string | null): CategoryId | null =>
  value && isCategoryId(value) ? value : null;

const toTransaction = (row: TransactionRow): Transaction => ({
  id: row.id,
  createdBy: row.created_by,
  paidBy: row.paid_by,
  accountId: row.account_id,
  kind: row.kind,
  amount: moneyFromCents(row.amount_cents),
  occurredAt: new Date(row.occurred_at),
  merchant: row.merchant,
  categoryId: toCategoryId(row.category_id),
  note: row.note,
  status: row.status,
  split: row.split,
  visibility: row.visibility,
  source: row.source,
  location:
    row.location_lat !== null && row.location_lng !== null
      ? {
          latitude: row.location_lat,
          longitude: row.location_lng,
          ...(row.location_label ? { label: row.location_label } : {}),
        }
      : null,
  ...(row.source === MANUAL_SOURCE ? {} : { capture: captureOf(row) }),
  ...(row.deductible_kind ? { deductibleKind: row.deductible_kind } : {}),
});

const changesToRow = (changes: TransactionChanges): Record<string, unknown> => {
  const row: Record<string, unknown> = {};
  if (changes.amount) row.amount_cents = changes.amount.cents;
  if (changes.merchant !== undefined) row.merchant = changes.merchant;
  if (changes.categoryId !== undefined) row.category_id = changes.categoryId;
  if (changes.accountId !== undefined) row.account_id = changes.accountId;
  if (changes.note !== undefined) row.note = changes.note;
  if (changes.split) row.split = changes.split;
  if (changes.visibility) row.visibility = changes.visibility;
  if (changes.occurredAt) row.occurred_at = changes.occurredAt.toISOString();
  if (changes.deductibleKind !== undefined) row.deductible_kind = changes.deductibleKind;
  return row;
};

export class SupabaseTransactionRepository implements TransactionRepository {
  constructor(private readonly context: SupabaseContext) {}

  async list(filter: TransactionFilter): Promise<Result<Transaction[], DataError>> {
    let query = this.context.client
      .from('transactions')
      .select(COLUMNS)
      .order('occurred_at', { ascending: false });
    if (filter.status) query = query.eq('status', filter.status);
    if (filter.from) query = query.gte('occurred_at', filter.from.toISOString());
    if (filter.to) query = query.lte('occurred_at', filter.to.toISOString());
    if (filter.search) query = query.ilike('merchant', `%${filter.search.replace(/[%_]/g, '')}%`);
    if (filter.limit) query = query.limit(filter.limit);
    const { data, error } = await query;
    if (error) return err(toDataError(error));
    return ok((data as TransactionRow[]).map(toTransaction));
  }

  async findById(id: string): Promise<Result<Transaction, DataError>> {
    const { data, error } = await this.context.client
      .from('transactions')
      .select(COLUMNS)
      .eq('id', id)
      .single();
    if (error) return err(toDataError(error));
    return ok(toTransaction(data as TransactionRow));
  }

  async create(input: NewTransaction): Promise<Result<Transaction, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const { data, error } = await this.context.client
      .from('transactions')
      .insert({
        household_id: householdId.value,
        account_id: input.accountId,
        kind: input.kind,
        amount_cents: input.amount.cents,
        occurred_at: input.occurredAt.toISOString(),
        merchant: input.merchant,
        category_id: input.categoryId,
        note: input.note,
        status: input.status,
        split: input.split,
        visibility: input.visibility,
        source: input.source,
        confirmed_at: input.status === 'confirmed' ? new Date().toISOString() : null,
      })
      .select(COLUMNS)
      .single();
    if (error) return err(toDataError(error));
    return ok(toTransaction(data as TransactionRow));
  }

  async update(id: string, changes: TransactionChanges): Promise<Result<Transaction, DataError>> {
    const { data, error } = await this.context.client
      .from('transactions')
      .update(changesToRow(changes))
      .eq('id', id)
      .select(COLUMNS)
      .single();
    if (error) return err(toDataError(error));
    return ok(toTransaction(data as TransactionRow));
  }

  async setStatus(
    ids: readonly string[],
    status: TransactionStatus,
  ): Promise<Result<void, DataError>> {
    const { error } = await this.context.client
      .from('transactions')
      .update({ status, confirmed_at: status === 'confirmed' ? new Date().toISOString() : null })
      .in('id', [...ids]);
    return error ? err(toDataError(error)) : ok(undefined);
  }

  async clearDuplicateFlag(id: string): Promise<Result<void, DataError>> {
    const { error } = await this.context.client
      .from('transactions')
      .update({ possible_duplicate_of: null })
      .eq('id', id);
    return error ? err(toDataError(error)) : ok(undefined);
  }
}

export class SupabaseCategoryRepository implements CategoryRepository {
  private cache: Category[] | null = null;

  constructor(private readonly context: SupabaseContext) {}

  async list(): Promise<Result<Category[], DataError>> {
    if (this.cache) return ok(this.cache);
    const { data, error } = await this.context.client
      .from('categories')
      .select('id, name, concept, is_small_spend')
      .order('sort_order');
    if (error) return err(toDataError(error));
    this.cache = data.flatMap((row) =>
      isCategoryId(row.id)
        ? [
            {
              id: row.id,
              name: row.name,
              concept: row.concept as BudgetConcept,
              isSmallSpend: row.is_small_spend,
            },
          ]
        : [],
    );
    return ok(this.cache);
  }
}
