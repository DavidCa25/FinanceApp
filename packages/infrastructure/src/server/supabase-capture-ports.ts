import type { CapturePorts, Clock, DataError, StoredTemplate } from '@nido/application';
import {
  type ChargeFingerprint,
  err,
  isCategoryId,
  type LearnedCategory,
  ok,
  type Result,
} from '@nido/domain';
import type { SupabaseClient } from '@supabase/supabase-js';
import { moneyFromCents } from '../repositories/mappers';
import { toDataError } from '../repositories/supabase-context';
import { createSupabaseIngestPorts } from './supabase-ingest-ports';

const RECENT_LIMIT = 200;
const UNIQUE_VIOLATION = '23505';
const MAX_INSTALLMENT_DESCRIPTION = 80;

/** Adaptadores de la tubería de captura con la llave de servicio (solo backend). */
export const createSupabaseCapturePorts = (admin: SupabaseClient, clock: Clock): CapturePorts => {
  const { hashToken, findTokenOwner, markTokenUsed } = createSupabaseIngestPorts(admin, clock);
  return {
    hashToken,
    findTokenOwner,
    markTokenUsed,
    clock,

    async learnedTemplates(householdId): Promise<Result<StoredTemplate[], DataError>> {
      const { data, error } = await admin
        .from('message_templates')
        .select('id, channel, source, pattern')
        .eq('household_id', householdId)
        .order('created_at', { ascending: false });
      if (error) return err(toDataError(error));
      return ok(data as StoredTemplate[]);
    },

    async learnedCategories(householdId): Promise<Result<LearnedCategory[], DataError>> {
      const { data, error } = await admin
        .from('category_rules')
        .select('merchant_key, category_id')
        .eq('household_id', householdId);
      if (error) return err(toDataError(error));
      return ok(
        (data as Array<{ merchant_key: string; category_id: string }>).flatMap((row) =>
          isCategoryId(row.category_id)
            ? [{ merchantKey: row.merchant_key, categoryId: row.category_id }]
            : [],
        ),
      );
    },

    async findAccountByLast4(householdId, userId, last4) {
      const { data, error } = await admin
        .from('accounts')
        .select('id, owner_id, kind')
        .eq('household_id', householdId)
        .eq('last4', last4)
        .is('archived_at', null);
      if (error) return err(toDataError(error));
      const rows = data as Array<{ id: string; owner_id: string; kind: string }>;
      // Si los dos tienen una tarjeta con la misma terminación, gana la de quien mandó el aviso.
      const match = rows.find((row) => row.owner_id === userId) ?? rows[0];
      return ok(match ? { id: match.id, isCredit: match.kind === 'credit' } : null);
    },

    async recentCharges(householdId, since, kind): Promise<Result<ChargeFingerprint[], DataError>> {
      const { data, error } = await admin
        .from('transactions')
        .select('id, amount_cents, occurred_at, account_id, card_last4, merchant')
        .eq('household_id', householdId)
        .eq('kind', kind)
        .neq('status', 'discarded')
        .gte('occurred_at', since.toISOString())
        .limit(RECENT_LIMIT);
      if (error) return err(toDataError(error));
      return ok(
        (
          data as Array<{
            id: string;
            amount_cents: number;
            occurred_at: string;
            account_id: string | null;
            card_last4: string | null;
            merchant: string;
          }>
        ).map((row) => ({
          id: row.id,
          amount: moneyFromCents(row.amount_cents),
          occurredAtMs: new Date(row.occurred_at).getTime(),
          accountId: row.account_id,
          cardLast4: row.card_last4,
          merchant: row.merchant,
        })),
      );
    },

    async createCapturedCharge(draft) {
      const { data, error } = await admin
        .from('transactions')
        .insert({
          household_id: draft.householdId,
          created_by: draft.userId,
          paid_by: draft.userId,
          account_id: draft.accountId,
          transfer_account_id: draft.transferAccountId,
          kind: draft.kind,
          amount_cents: draft.amount.cents,
          occurred_at: draft.occurredAt.toISOString(),
          merchant: draft.merchant,
          category_id: draft.categoryId,
          status: 'pending',
          source: draft.source,
          card_last4: draft.cardLast4,
          original_amount_cents: draft.originalCurrency ? draft.amount.cents : null,
          original_currency: draft.originalCurrency,
          possible_duplicate_of: draft.possibleDuplicateOf,
        })
        .select('id')
        .single();
      if (error) return err(toDataError(error));
      return ok(data.id as string);
    },

    async saveRawEvent(event) {
      const { error } = await admin.from('raw_events').insert({
        household_id: event.householdId,
        user_id: event.userId,
        channel: event.channel,
        source: event.source,
        message: event.message,
        payload: event.payload,
        status: event.status,
        transaction_id: event.transactionId,
        processing_error: event.error,
      });
      return error ? err(toDataError(error)) : ok(undefined);
    },

    async saveDetectedInstallments(householdId, userId, installments) {
      let created = 0;
      for (const item of installments) {
        const { error } = await admin.from('installment_plans').insert({
          household_id: householdId,
          created_by: userId,
          description: item.description.slice(0, MAX_INSTALLMENT_DESCRIPTION),
          total_cents: item.total.cents,
          months: item.months,
          first_payment: item.firstPayment.toISO(),
          source: 'statement',
        });
        // Ya estaba registrado de un estado de cuenta anterior: no se duplica.
        if (error?.code === UNIQUE_VIOLATION) continue;
        if (error) return err(toDataError(error));
        created += 1;
      }
      return ok(created);
    },
  };
};
