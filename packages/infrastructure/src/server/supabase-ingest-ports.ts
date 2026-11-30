import type {
  Clock,
  DataError,
  IngestPorts,
  PendingTransactionDraft,
  TokenOwner,
} from '@nido/application';
import { domainError, err, ok, type Result } from '@nido/domain';
import type { SupabaseClient } from '@supabase/supabase-js';
import { sha256Hex } from './token-hasher';

const toDataError = (message: string): DataError => domainError('UNKNOWN', message);

/**
 * Adaptadores de ingesta con la llave de servicio. Solo corren en el backend:
 * validan el token del atajo y escriben en nombre de su dueño.
 */
export const createSupabaseIngestPorts = (admin: SupabaseClient, clock: Clock): IngestPorts => ({
  hashToken: sha256Hex,
  clock,

  async findTokenOwner(tokenHash): Promise<Result<TokenOwner | null, DataError>> {
    const { data, error } = await admin
      .from('ingest_tokens')
      .select('id, user_id, household_id')
      .eq('token_hash', tokenHash)
      .is('revoked_at', null)
      .maybeSingle();
    if (error) return err(toDataError(error.message));
    return ok(
      data ? { tokenId: data.id, userId: data.user_id, householdId: data.household_id } : null,
    );
  },

  async markTokenUsed(tokenId, at) {
    await admin.from('ingest_tokens').update({ last_used_at: at.toISOString() }).eq('id', tokenId);
  },

  async findAccountByWalletName(householdId, ownerId, card) {
    const { data, error } = await admin
      .from('accounts')
      .select('id, name, wallet_name')
      .eq('household_id', householdId)
      .eq('owner_id', ownerId)
      .is('archived_at', null);
    if (error) return err(toDataError(error.message));
    const wanted = card.trim().toLowerCase();
    const match = data.find(
      (account) =>
        account.wallet_name?.toLowerCase() === wanted || account.name.toLowerCase() === wanted,
    );
    return ok(match?.id ?? null);
  },

  async createPendingTransaction(draft: PendingTransactionDraft) {
    const { data, error } = await admin
      .from('transactions')
      .insert({
        household_id: draft.householdId,
        created_by: draft.userId,
        paid_by: draft.userId,
        account_id: draft.accountId,
        kind: 'expense',
        amount_cents: draft.amount.cents,
        occurred_at: draft.occurredAt.toISOString(),
        merchant: draft.merchant,
        category_id: draft.categoryId,
        status: 'pending',
        source: 'apple_pay',
        location_lat: draft.location?.latitude ?? null,
        location_lng: draft.location?.longitude ?? null,
        location_label: draft.location?.label ?? null,
      })
      .select('id')
      .single();
    if (error) return err(toDataError(error.message));
    return ok(data.id as string);
  },

  async saveRawEvent(event) {
    const { error } = await admin.from('raw_events').insert({
      household_id: event.householdId,
      user_id: event.userId,
      channel: 'apple_pay',
      payload: event.payload,
      transaction_id: event.transactionId,
      processing_error: event.error,
    });
    return error ? err(toDataError(error.message)) : ok(undefined);
  },
});
