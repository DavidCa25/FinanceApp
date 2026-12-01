import type {
  AlertsJobPorts,
  CalendarData,
  CalendarFeedPorts,
  Clock,
  DataError,
  HouseholdData,
  PushTarget,
  SnapshotTransaction,
  StoredAlert,
  SubscriptionDecision,
} from '@nido/application';
import {
  type BudgetConcept,
  type CategoryId,
  err,
  isBudgetConcept,
  isCategoryId,
  ok,
  type Result,
} from '@nido/domain';
import type { SupabaseClient } from '@supabase/supabase-js';
import { moneyFromCents } from '../repositories/mappers';
import {
  ACCOUNT_COLUMNS,
  type AccountRow,
  toAccount,
} from '../repositories/supabase-account-repository';
import { toDataError } from '../repositories/supabase-context';
import {
  INSTALLMENT_COLUMNS,
  type InstallmentRow,
  PERSON_COLUMNS,
  type PersonRow,
  RULE_SETTINGS_COLUMNS,
  type RuleSettingsRow,
  toInstallment,
  toPerson,
  toRuleSettings,
} from '../repositories/supabase-control-repositories';
import {
  GOAL_COLUMNS,
  type GoalRow,
  INCOME_COLUMNS,
  type IncomeRow,
  PAY_SCHEDULE_COLUMNS,
  type PayScheduleRow,
  toGoal,
  toIncome,
  toMemberSchedule,
} from '../repositories/supabase-planning-repositories';
import { sha256Hex } from './token-hasher';
import { generateVapidKeys, sendWebPush, type VapidKeys } from './web-push';

const HISTORY_DAYS = 400;
const MILLISECONDS_PER_DAY = 86_400_000;
const HISTORY_LIMIT = 5000;

const toCategory = (value: string | null): CategoryId | null =>
  value && isCategoryId(value) ? value : null;

const query = async <T>(
  promise: PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<Result<T, DataError>> => {
  const { data, error } = await promise;
  return error ? err(toDataError(new Error(error.message))) : ok(data as T);
};

/** Llaves VAPID: se generan la primera vez y quedan guardadas en la base. */
export const createVapidKeyStore = (admin: SupabaseClient) => {
  let cached: VapidKeys | null = null;
  return async (): Promise<VapidKeys> => {
    if (cached) return cached;
    const candidate = await generateVapidKeys();
    const { data, error } = await admin.rpc('get_or_init_push_keys', {
      p_public_key: candidate.publicKey,
      p_private_jwk: candidate.privateJwk,
    });
    const stored = (data as Array<{ public_key: string; private_jwk: JsonWebKey }> | null)?.[0];
    if (error || !stored)
      throw new Error(`No se pudieron preparar las llaves de push: ${error?.message ?? 'vacío'}`);
    cached = { publicKey: stored.public_key, privateJwk: stored.private_jwk };
    return cached;
  };
};

/** Lo que el backend lee de un hogar (con la llave de servicio: todas las cuentas y movimientos). */
export const loadHouseholdData = async (
  admin: SupabaseClient,
  clock: Clock,
  householdId: string,
): Promise<Result<HouseholdData, DataError>> => {
  const since = new Date(clock.now().getTime() - HISTORY_DAYS * MILLISECONDS_PER_DAY).toISOString();
  const [
    members,
    schedules,
    incomes,
    accounts,
    transactions,
    installments,
    settings,
    decisions,
    budget,
    categories,
  ] = await Promise.all([
    query<Array<{ user_id: string }>>(
      admin
        .from('household_members')
        .select('user_id')
        .eq('household_id', householdId)
        .order('joined_at'),
    ),
    query<PayScheduleRow[]>(
      admin.from('pay_schedules').select(PAY_SCHEDULE_COLUMNS).eq('household_id', householdId),
    ),
    query<IncomeRow[]>(
      admin.from('incomes').select(INCOME_COLUMNS).eq('household_id', householdId),
    ),
    query<AccountRow[]>(
      admin
        .from('accounts')
        .select(ACCOUNT_COLUMNS)
        .eq('household_id', householdId)
        .is('archived_at', null),
    ),
    query<
      Array<{
        merchant: string;
        amount_cents: number;
        occurred_at: string;
        category_id: string | null;
        account_id: string | null;
        kind: SnapshotTransaction['kind'];
        transfer_account_id: string | null;
      }>
    >(
      admin
        .from('transactions')
        .select(
          'merchant, amount_cents, occurred_at, category_id, account_id, kind, transfer_account_id',
        )
        .eq('household_id', householdId)
        .eq('status', 'confirmed')
        .gte('occurred_at', since)
        .limit(HISTORY_LIMIT),
    ),
    query<InstallmentRow[]>(
      admin.from('installment_plans').select(INSTALLMENT_COLUMNS).eq('household_id', householdId),
    ),
    query<RuleSettingsRow | null>(
      admin
        .from('rule_settings')
        .select(RULE_SETTINGS_COLUMNS)
        .eq('household_id', householdId)
        .maybeSingle(),
    ),
    query<Array<{ merchant_key: string; status: SubscriptionDecision }>>(
      admin
        .from('subscription_decisions')
        .select('merchant_key, status')
        .eq('household_id', householdId),
    ),
    query<Array<{ concept: string; amount_cents: number }>>(
      admin
        .from('budget_allocations')
        .select('concept, amount_cents')
        .eq('household_id', householdId),
    ),
    query<Array<{ id: string; concept: string }>>(
      admin
        .from('categories')
        .select('id, concept')
        .or(`household_id.is.null,household_id.eq.${householdId}`),
    ),
  ]);
  if (!members.ok) return members;
  if (!schedules.ok) return schedules;
  if (!incomes.ok) return incomes;
  if (!accounts.ok) return accounts;
  if (!transactions.ok) return transactions;
  if (!installments.ok) return installments;
  if (!settings.ok) return settings;
  if (!decisions.ok) return decisions;
  if (!budget.ok) return budget;
  if (!categories.ok) return categories;
  return ok({
    householdId,
    memberIds: members.value.map((row) => row.user_id),
    schedules: schedules.value.map(toMemberSchedule),
    incomes: incomes.value.map(toIncome),
    accounts: accounts.value.map(toAccount),
    transactions: transactions.value.map((row) => ({
      merchant: row.merchant,
      amount: moneyFromCents(row.amount_cents),
      occurredAt: new Date(row.occurred_at),
      categoryId: toCategory(row.category_id),
      accountId: row.account_id,
      kind: row.kind,
      transferAccountId: row.transfer_account_id,
    })),
    installments: installments.value.map(toInstallment),
    settings: settings.value ? toRuleSettings(settings.value) : null,
    decisions: new Map(decisions.value.map((row) => [row.merchant_key, row.status])),
    budget: Object.fromEntries(
      budget.value
        .filter((row): row is { concept: BudgetConcept; amount_cents: number } =>
          isBudgetConcept(row.concept),
        )
        .map((row) => [row.concept, moneyFromCents(row.amount_cents)]),
    ),
    categoryConcepts: new Map(
      categories.value
        .filter(
          (row): row is { id: CategoryId; concept: BudgetConcept } =>
            isCategoryId(row.id) && isBudgetConcept(row.concept),
        )
        .map((row) => [row.id, row.concept]),
    ),
  });
};

export const createSupabaseAlertsJobPorts = (
  admin: SupabaseClient,
  clock: Clock,
  options: { readonly pushSubject: string; readonly vapidKeys: () => Promise<VapidKeys> },
): AlertsJobPorts => ({
  clock,

  async listHouseholdIds() {
    const rows = await query<Array<{ id: string }>>(admin.from('households').select('id'));
    return rows.ok ? ok(rows.value.map((row) => row.id)) : rows;
  },

  loadHouseholdData: (householdId) => loadHouseholdData(admin, clock, householdId),

  async saveNewAlerts(householdId, alerts): Promise<Result<StoredAlert[], DataError>> {
    if (alerts.length === 0) return ok([]);
    const { data, error } = await admin
      .from('alerts')
      .upsert(
        alerts.map((alert) => ({
          household_id: householdId,
          user_id: alert.audienceUserId,
          rule_id: alert.ruleId,
          severity: alert.severity,
          dedupe_key: alert.dedupeKey,
          title: alert.title,
          body: alert.body,
          subject_id: alert.subjectId,
        })),
        { onConflict: 'household_id,dedupe_key', ignoreDuplicates: true },
      )
      .select('id, dedupe_key');
    if (error) return err(toDataError(error));
    const inserted = new Map(
      (data as Array<{ id: string; dedupe_key: string }>).map((row) => [row.dedupe_key, row.id]),
    );
    return ok(
      alerts.flatMap((alert) => {
        const id = inserted.get(alert.dedupeKey);
        return id ? [{ ...alert, id }] : [];
      }),
    );
  },

  async pushTargets(householdId): Promise<Result<PushTarget[], DataError>> {
    const rows = await query<
      Array<{ id: string; user_id: string; endpoint: string; p256dh: string; auth: string }>
    >(
      admin
        .from('push_subscriptions')
        .select('id, user_id, endpoint, p256dh, auth')
        .eq('household_id', householdId),
    );
    if (!rows.ok) return rows;
    return ok(
      rows.value.map((row) => ({
        id: row.id,
        userId: row.user_id,
        endpoint: row.endpoint,
        p256dh: row.p256dh,
        auth: row.auth,
      })),
    );
  },

  async sendPush(target, message) {
    return sendWebPush(
      target,
      JSON.stringify(message),
      await options.vapidKeys(),
      options.pushSubject,
    );
  },

  async removePushTarget(id) {
    await admin.from('push_subscriptions').delete().eq('id', id);
  },

  async markPushed(alertIds) {
    if (alertIds.length === 0) return;
    await admin
      .from('alerts')
      .update({ pushed_at: clock.now().toISOString() })
      .in('id', [...alertIds]);
  },
});

export const createSupabaseCalendarPorts = (
  admin: SupabaseClient,
  clock: Clock,
): CalendarFeedPorts => ({
  clock,
  hashToken: sha256Hex,

  async findCalendarOwner(tokenHash) {
    const rows = await query<{ user_id: string; household_id: string } | null>(
      admin
        .from('calendar_tokens')
        .select('user_id, household_id')
        .eq('token_hash', tokenHash)
        .is('revoked_at', null)
        .maybeSingle(),
    );
    if (!rows.ok) return rows;
    return ok(
      rows.value ? { userId: rows.value.user_id, householdId: rows.value.household_id } : null,
    );
  },

  async loadCalendarData(owner): Promise<Result<CalendarData, DataError>> {
    const visibleTo = (column: string) => `visibility.eq.shared,${column}.eq.${owner.userId}`;
    const [schedules, accounts, goals, people] = await Promise.all([
      query<PayScheduleRow[]>(
        admin
          .from('pay_schedules')
          .select(PAY_SCHEDULE_COLUMNS)
          .eq('household_id', owner.householdId),
      ),
      query<AccountRow[]>(
        admin
          .from('accounts')
          .select(ACCOUNT_COLUMNS)
          .eq('household_id', owner.householdId)
          .is('archived_at', null)
          .or(visibleTo('owner_id')),
      ),
      query<GoalRow[]>(
        admin
          .from('goals')
          .select(GOAL_COLUMNS)
          .eq('household_id', owner.householdId)
          .is('archived_at', null)
          .or(`scope.eq.shared,created_by.eq.${owner.userId}`),
      ),
      query<PersonRow[]>(
        admin
          .from('people')
          .select(PERSON_COLUMNS)
          .eq('household_id', owner.householdId)
          .or(visibleTo('created_by')),
      ),
    ]);
    if (!schedules.ok) return schedules;
    if (!accounts.ok) return accounts;
    if (!goals.ok) return goals;
    if (!people.ok) return people;
    return ok({
      schedules: schedules.value.map(toMemberSchedule),
      accounts: accounts.value.map(toAccount),
      goals: goals.value.map(toGoal),
      people: people.value.map(toPerson),
    });
  },
});
