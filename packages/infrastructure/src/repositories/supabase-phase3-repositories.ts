import type {
  AnnualExpenseInput,
  AnnualExpenseRepository,
  DataError,
  Investment,
  InvestmentInput,
  InvestmentRepository,
  LoanInput,
  LoanRecord,
  LoanRepository,
  MoneyDate,
  MoneyDateRepository,
  NetWorthHistoryRepository,
  NetWorthSnapshot,
  SettlementInput,
  SettlementRecord,
  SettlementRepository,
  StoredTip,
  TipRepository,
} from '@nido/application';
import {
  type AnnualExpense,
  type CalendarDate,
  type DailyTip,
  err,
  isLessonTopic,
  type Money,
  ok,
  type Result,
  type TipFeedback,
} from '@nido/domain';
import { dateFromIso, moneyFromCents } from './mappers';
import { type SupabaseContext, toDataError } from './supabase-context';

// ----------------------------------------------------------------- Pagos entre la pareja

interface SettlementRow {
  id: string;
  from_user: string;
  to_user: string;
  amount_cents: number;
  paid_on: string;
  created_by: string;
}

const SETTLEMENT_COLUMNS = 'id, from_user, to_user, amount_cents, paid_on, created_by';

const toSettlement = (row: SettlementRow): SettlementRecord => ({
  id: row.id,
  fromUser: row.from_user,
  toUser: row.to_user,
  amount: moneyFromCents(row.amount_cents),
  paidOn: dateFromIso(row.paid_on),
  createdBy: row.created_by,
});

export class SupabaseSettlementRepository implements SettlementRepository {
  constructor(private readonly context: SupabaseContext) {}

  async list(): Promise<Result<SettlementRecord[], DataError>> {
    const { data, error } = await this.context.client
      .from('settlements')
      .select(SETTLEMENT_COLUMNS)
      .order('paid_on', { ascending: false });
    if (error) return err(toDataError(error));
    return ok((data as SettlementRow[]).map(toSettlement));
  }

  async create(input: SettlementInput): Promise<Result<SettlementRecord, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const { data, error } = await this.context.client
      .from('settlements')
      .insert({
        household_id: householdId.value,
        from_user: input.fromUser,
        to_user: input.toUser,
        amount_cents: input.amount.cents,
        paid_on: input.paidOn.toISO(),
      })
      .select(SETTLEMENT_COLUMNS)
      .single();
    if (error) return err(toDataError(error));
    return ok(toSettlement(data as SettlementRow));
  }

  async remove(id: string): Promise<Result<void, DataError>> {
    const { error } = await this.context.client.from('settlements').delete().eq('id', id);
    return error ? err(toDataError(error)) : ok(undefined);
  }
}

// ----------------------------------------------------------------- Préstamos

export interface LoanRow {
  id: string;
  counterparty: string;
  direction: LoanRecord['direction'];
  principal_cents: number;
  due_date: string | null;
  visibility: LoanRecord['visibility'];
  loan_payments: Array<{ id: string; amount_cents: number; paid_on: string }>;
}

export const LOAN_COLUMNS =
  'id, counterparty, direction, principal_cents, due_date, visibility, loan_payments(id, amount_cents, paid_on)';

export const toLoan = (row: LoanRow): LoanRecord => ({
  id: row.id,
  counterparty: row.counterparty,
  direction: row.direction,
  principal: moneyFromCents(row.principal_cents),
  payments: row.loan_payments.map((payment) => ({
    id: payment.id,
    amount: moneyFromCents(payment.amount_cents),
    paidOn: dateFromIso(payment.paid_on),
  })),
  dueDate: row.due_date ? dateFromIso(row.due_date) : null,
  visibility: row.visibility,
});

export class SupabaseLoanRepository implements LoanRepository {
  constructor(private readonly context: SupabaseContext) {}

  async list(): Promise<Result<LoanRecord[], DataError>> {
    const { data, error } = await this.context.client
      .from('loans')
      .select(LOAN_COLUMNS)
      .order('created_at', { ascending: false });
    if (error) return err(toDataError(error));
    return ok((data as unknown as LoanRow[]).map(toLoan));
  }

  async create(input: LoanInput): Promise<Result<LoanRecord, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const { data, error } = await this.context.client
      .from('loans')
      .insert({
        household_id: householdId.value,
        counterparty: input.counterparty,
        direction: input.direction,
        principal_cents: input.principal.cents,
        due_date: input.dueDate?.toISO() ?? null,
        visibility: input.visibility,
      })
      .select(LOAN_COLUMNS)
      .single();
    if (error) return err(toDataError(error));
    return ok(toLoan(data as unknown as LoanRow));
  }

  async addPayment(loanId: string, amount: Money): Promise<Result<void, DataError>> {
    const { error } = await this.context.client
      .from('loan_payments')
      .insert({ loan_id: loanId, amount_cents: amount.cents });
    return error ? err(toDataError(error)) : ok(undefined);
  }

  async update(id: string, input: LoanInput): Promise<Result<LoanRecord, DataError>> {
    const { data, error } = await this.context.client
      .from('loans')
      .update({
        counterparty: input.counterparty,
        direction: input.direction,
        principal_cents: input.principal.cents,
        due_date: input.dueDate?.toISO() ?? null,
        visibility: input.visibility,
      })
      .eq('id', id)
      .select(LOAN_COLUMNS)
      .single();
    if (error) return err(toDataError(error));
    return ok(toLoan(data as unknown as LoanRow));
  }

  async removePayment(paymentId: string): Promise<Result<void, DataError>> {
    const { error } = await this.context.client.from('loan_payments').delete().eq('id', paymentId);
    return error ? err(toDataError(error)) : ok(undefined);
  }

  async remove(id: string): Promise<Result<void, DataError>> {
    const { error } = await this.context.client.from('loans').delete().eq('id', id);
    return error ? err(toDataError(error)) : ok(undefined);
  }
}

// ----------------------------------------------------------------- Gastos anuales

interface AnnualRow {
  id: string;
  name: string;
  amount_cents: number;
  due_month: number;
  due_day: number;
}

const ANNUAL_COLUMNS = 'id, name, amount_cents, due_month, due_day';

const toAnnual = (row: AnnualRow): AnnualExpense => ({
  id: row.id,
  name: row.name,
  amount: moneyFromCents(row.amount_cents),
  month: row.due_month,
  day: row.due_day,
});

export class SupabaseAnnualExpenseRepository implements AnnualExpenseRepository {
  constructor(private readonly context: SupabaseContext) {}

  async list(): Promise<Result<AnnualExpense[], DataError>> {
    const { data, error } = await this.context.client
      .from('annual_expenses')
      .select(ANNUAL_COLUMNS)
      .order('due_month');
    if (error) return err(toDataError(error));
    return ok((data as AnnualRow[]).map(toAnnual));
  }

  async save(input: AnnualExpenseInput, id?: string): Promise<Result<AnnualExpense, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const row = {
      household_id: householdId.value,
      name: input.name,
      amount_cents: input.amount.cents,
      due_month: input.month,
      due_day: input.day,
    };
    const query = id
      ? this.context.client.from('annual_expenses').update(row).eq('id', id)
      : this.context.client.from('annual_expenses').insert(row);
    const { data, error } = await query.select(ANNUAL_COLUMNS).single();
    if (error) return err(toDataError(error));
    return ok(toAnnual(data as AnnualRow));
  }

  async remove(id: string): Promise<Result<void, DataError>> {
    const { error } = await this.context.client.from('annual_expenses').delete().eq('id', id);
    return error ? err(toDataError(error)) : ok(undefined);
  }
}

// ----------------------------------------------------------------- Inversiones y patrimonio

export interface InvestmentRow {
  id: string;
  owner_id: string;
  name: string;
  kind: Investment['kind'];
  current_value_cents: number;
  contributed_cents: number | null;
  visibility: Investment['visibility'];
  updated_at: string;
}

export const INVESTMENT_COLUMNS =
  'id, owner_id, name, kind, current_value_cents, contributed_cents, visibility, updated_at';

export const toInvestment = (row: InvestmentRow): Investment => ({
  id: row.id,
  ownerId: row.owner_id,
  name: row.name,
  kind: row.kind,
  currentValue: moneyFromCents(row.current_value_cents),
  contributed: row.contributed_cents === null ? null : moneyFromCents(row.contributed_cents),
  visibility: row.visibility,
  updatedAt: new Date(row.updated_at),
});

export class SupabaseInvestmentRepository implements InvestmentRepository {
  constructor(private readonly context: SupabaseContext) {}

  async list(): Promise<Result<Investment[], DataError>> {
    const { data, error } = await this.context.client
      .from('investments')
      .select(INVESTMENT_COLUMNS)
      .order('name');
    if (error) return err(toDataError(error));
    return ok((data as InvestmentRow[]).map(toInvestment));
  }

  async save(input: InvestmentInput, id?: string): Promise<Result<Investment, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const row = {
      household_id: householdId.value,
      name: input.name,
      kind: input.kind,
      current_value_cents: input.currentValue.cents,
      contributed_cents: input.contributed?.cents ?? null,
      visibility: input.visibility,
      updated_at: new Date().toISOString(),
    };
    const query = id
      ? this.context.client.from('investments').update(row).eq('id', id)
      : this.context.client.from('investments').insert(row);
    const { data, error } = await query.select(INVESTMENT_COLUMNS).single();
    if (error) return err(toDataError(error));
    return ok(toInvestment(data as InvestmentRow));
  }

  async remove(id: string): Promise<Result<void, DataError>> {
    const { error } = await this.context.client.from('investments').delete().eq('id', id);
    return error ? err(toDataError(error)) : ok(undefined);
  }
}

export class SupabaseNetWorthHistoryRepository implements NetWorthHistoryRepository {
  constructor(private readonly context: SupabaseContext) {}

  async list(): Promise<Result<NetWorthSnapshot[], DataError>> {
    const { data, error } = await this.context.client
      .from('net_worth_snapshots')
      .select('month, assets_cents, liabilities_cents')
      .order('month');
    if (error) return err(toDataError(error));
    return ok(
      (data as Array<{ month: string; assets_cents: number; liabilities_cents: number }>).map(
        (row) => ({
          month: dateFromIso(row.month),
          assets: moneyFromCents(row.assets_cents),
          liabilities: moneyFromCents(row.liabilities_cents),
        }),
      ),
    );
  }
}

export class SupabaseMoneyDateRepository implements MoneyDateRepository {
  constructor(private readonly context: SupabaseContext) {}

  async list(): Promise<Result<MoneyDate[], DataError>> {
    const { data, error } = await this.context.client
      .from('money_dates')
      .select('id, held_on, agreements')
      .order('held_on', { ascending: false });
    if (error) return err(toDataError(error));
    return ok(
      (data as Array<{ id: string; held_on: string; agreements: string }>).map((row) => ({
        id: row.id,
        heldOn: dateFromIso(row.held_on),
        agreements: row.agreements,
      })),
    );
  }

  async create(agreements: string, heldOn: CalendarDate): Promise<Result<MoneyDate, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const { data, error } = await this.context.client
      .from('money_dates')
      .insert({ household_id: householdId.value, agreements, held_on: heldOn.toISO() })
      .select('id, held_on, agreements')
      .single();
    if (error) return err(toDataError(error));
    const row = data as { id: string; held_on: string; agreements: string };
    return ok({ id: row.id, heldOn: dateFromIso(row.held_on), agreements: row.agreements });
  }

  async update(id: string, agreements: string): Promise<Result<MoneyDate, DataError>> {
    const { data, error } = await this.context.client
      .from('money_dates')
      .update({ agreements })
      .eq('id', id)
      .select('id, held_on, agreements')
      .single();
    if (error) return err(toDataError(error));
    const row = data as { id: string; held_on: string; agreements: string };
    return ok({ id: row.id, heldOn: dateFromIso(row.held_on), agreements: row.agreements });
  }
}

// ----------------------------------------------------------------- Consejos

export interface TipRow {
  id: string;
  tip_date: string;
  tip_id: string;
  kind: DailyTip['kind'];
  topic: string;
  title: string;
  body: string;
  action: string;
  source: string | null;
  feedback: TipFeedback | null;
  baseline: number | string | null;
}

export const TIP_COLUMNS =
  'id, tip_date, tip_id, kind, topic, title, body, action, source, feedback, baseline';
export const TIP_HISTORY_LIMIT = 120;

export const toStoredTip = (row: TipRow): StoredTip | null =>
  isLessonTopic(row.topic)
    ? {
        id: row.id,
        date: dateFromIso(row.tip_date),
        tipId: row.tip_id,
        kind: row.kind,
        topic: row.topic,
        title: row.title,
        body: row.body,
        action: row.action,
        source: row.source,
        feedback: row.feedback,
        baseline: row.baseline === null ? null : Number(row.baseline),
      }
    : null;

export const tipRows = (rows: readonly TipRow[]): StoredTip[] =>
  rows.map(toStoredTip).filter((tip): tip is StoredTip => tip !== null);

export const tipInsert = (tip: DailyTip, date: CalendarDate) => ({
  tip_date: date.toISO(),
  tip_id: tip.tipId,
  kind: tip.kind,
  topic: tip.topic,
  title: tip.title,
  body: tip.body,
  action: tip.action,
  source: tip.source,
});

export class SupabaseTipRepository implements TipRepository {
  constructor(private readonly context: SupabaseContext) {}

  async history(): Promise<Result<StoredTip[], DataError>> {
    const { data, error } = await this.context.client
      .from('daily_tips')
      .select(TIP_COLUMNS)
      .order('tip_date', { ascending: false })
      .limit(TIP_HISTORY_LIMIT);
    if (error) return err(toDataError(error));
    return ok(tipRows(data as TipRow[]));
  }

  async saveForDate(tip: DailyTip, date: CalendarDate): Promise<Result<StoredTip, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    // Si ya existe (lo generó la tarea diaria o el widget), se respeta el existente.
    const { error } = await this.context.client
      .from('daily_tips')
      .upsert(
        { household_id: householdId.value, ...tipInsert(tip, date) },
        { onConflict: 'user_id,tip_date', ignoreDuplicates: true },
      );
    if (error) return err(toDataError(error));
    const { data, error: readError } = await this.context.client
      .from('daily_tips')
      .select(TIP_COLUMNS)
      .eq('tip_date', date.toISO())
      .single();
    if (readError) return err(toDataError(readError));
    const stored = toStoredTip(data as TipRow);
    return stored ? ok(stored) : err(toDataError(new Error('Consejo con tema desconocido.')));
  }

  async answer(
    id: string,
    feedback: TipFeedback,
    baseline: number | null,
  ): Promise<Result<void, DataError>> {
    const { error } = await this.context.client
      .from('daily_tips')
      .update({ feedback, baseline, feedback_at: new Date().toISOString() })
      .eq('id', id);
    return error ? err(toDataError(error)) : ok(undefined);
  }
}
