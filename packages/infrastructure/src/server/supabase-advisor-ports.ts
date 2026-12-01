import type {
  AdvisorData,
  AdvisorServerPorts,
  Clock,
  DailyJobPorts,
  DataError,
  StoredTip,
  WidgetPorts,
} from '@nido/application';
import {
  type CategoryId,
  err,
  isCategoryId,
  loanStatus,
  Money,
  netLoans,
  ok,
  type Result,
} from '@nido/domain';
import type { SupabaseClient } from '@supabase/supabase-js';
import { toDataError } from '../repositories/supabase-context';
import {
  LOAN_COLUMNS,
  type LoanRow,
  TIP_COLUMNS,
  TIP_HISTORY_LIMIT,
  type TipRow,
  tipInsert,
  tipRows,
  toLoan,
  toStoredTip,
} from '../repositories/supabase-phase3-repositories';
import { createSupabaseIngestPorts } from './supabase-ingest-ports';
import { createSupabaseAlertsJobPorts, loadHouseholdData } from './supabase-jobs-ports';
import type { VapidKeys } from './web-push';

const loadAdvisorData = async (
  admin: SupabaseClient,
  clock: Clock,
  householdId: string,
): Promise<Result<AdvisorData, DataError>> => {
  const [base, investments, loans, categories] = await Promise.all([
    loadHouseholdData(admin, clock, householdId),
    admin.from('investments').select('current_value_cents').eq('household_id', householdId),
    admin.from('loans').select(LOAN_COLUMNS).eq('household_id', householdId),
    admin.from('categories').select('id, name'),
  ]);
  if (!base.ok) return base;
  if (investments.error) return err(toDataError(investments.error));
  if (loans.error) return err(toDataError(loans.error));
  if (categories.error) return err(toDataError(categories.error));
  const today = clock.today();
  return ok({
    ...base.value,
    investedTotal: (investments.data as Array<{ current_value_cents: number }>).reduce(
      (sum, row) => {
        const value = Money.fromCents(Number(row.current_value_cents));
        return value.ok ? sum.add(value.value) : sum;
      },
      Money.zero(),
    ),
    loansNet: netLoans(
      (loans.data as unknown as LoanRow[]).map((row) => loanStatus(toLoan(row), today)),
    ),
    categoryNames: new Map(
      (categories.data as Array<{ id: string; name: string }>)
        .filter((row): row is { id: CategoryId; name: string } => isCategoryId(row.id))
        .map((row) => [row.id, row.name]),
    ),
  });
};

/** Consejos con la llave de servicio (la tarea diaria y el widget no tienen sesión). */
export const createSupabaseAdvisorPorts = (
  admin: SupabaseClient,
  clock: Clock,
): AdvisorServerPorts => ({
  clock,
  loadAdvisorData: (householdId) => loadAdvisorData(admin, clock, householdId),

  async tipHistory(userId): Promise<Result<StoredTip[], DataError>> {
    const { data, error } = await admin
      .from('daily_tips')
      .select(TIP_COLUMNS)
      .eq('user_id', userId)
      .order('tip_date', { ascending: false })
      .limit(TIP_HISTORY_LIMIT);
    if (error) return err(toDataError(error));
    return ok(tipRows(data as TipRow[]));
  },

  async saveTip(userId, householdId, date, tip): Promise<Result<StoredTip, DataError>> {
    const { error } = await admin
      .from('daily_tips')
      .upsert(
        { user_id: userId, household_id: householdId, ...tipInsert(tip, date) },
        { onConflict: 'user_id,tip_date', ignoreDuplicates: true },
      );
    if (error) return err(toDataError(error));
    const { data, error: readError } = await admin
      .from('daily_tips')
      .select(TIP_COLUMNS)
      .eq('user_id', userId)
      .eq('tip_date', date.toISO())
      .single();
    if (readError) return err(toDataError(readError));
    const stored = toStoredTip(data as TipRow);
    return stored ? ok(stored) : err(toDataError(new Error('Consejo con tema desconocido.')));
  },
});

export const createSupabaseDailyJobPorts = (
  admin: SupabaseClient,
  clock: Clock,
  options: { readonly pushSubject: string; readonly vapidKeys: () => Promise<VapidKeys> },
): DailyJobPorts => {
  const alerts = createSupabaseAlertsJobPorts(admin, clock, options);
  return {
    ...createSupabaseAdvisorPorts(admin, clock),
    listHouseholdIds: alerts.listHouseholdIds,
    pushTargets: alerts.pushTargets,
    sendPush: alerts.sendPush,
    removePushTarget: alerts.removePushTarget,
    async markTipPushed(tipId) {
      await admin
        .from('daily_tips')
        .update({ pushed_at: clock.now().toISOString() })
        .eq('id', tipId);
    },
    async saveNetWorthSnapshot(householdId, month, assets, liabilities) {
      const { error } = await admin.from('net_worth_snapshots').upsert({
        household_id: householdId,
        month: month.toISO(),
        assets_cents: assets.cents,
        liabilities_cents: liabilities.cents,
      });
      return error ? err(toDataError(error)) : ok(undefined);
    },
  };
};

export const createSupabaseWidgetPorts = (admin: SupabaseClient, clock: Clock): WidgetPorts => {
  const { hashToken, findTokenOwner, markTokenUsed } = createSupabaseIngestPorts(admin, clock);
  return { ...createSupabaseAdvisorPorts(admin, clock), hashToken, findTokenOwner, markTokenUsed };
};
