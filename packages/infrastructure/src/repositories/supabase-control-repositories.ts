import type {
  AlertItem,
  AlertRepository,
  CalendarLinkRepository,
  DataError,
  InstallmentInput,
  InstallmentRecord,
  InstallmentRepository,
  Person,
  PersonInput,
  PersonRepository,
  PushSubscriptionInput,
  PushSubscriptionRepository,
  RuleSettings,
  RuleSettingsRepository,
  SubscriptionDecision,
  SubscriptionDecisionRepository,
} from '@nido/application';
import { type AlertSeverity, err, ok, type Result } from '@nido/domain';
import { dateFromIso, moneyFromCents } from './mappers';
import { type SupabaseContext, toDataError } from './supabase-context';

// ----------------------------------------------------------------- Meses sin intereses

export interface InstallmentRow {
  id: string;
  account_id: string | null;
  description: string;
  total_cents: number;
  months: number;
  first_payment: string;
  visibility: InstallmentRecord['visibility'];
}

export const INSTALLMENT_COLUMNS =
  'id, account_id, description, total_cents, months, first_payment, visibility';

export const toInstallment = (row: InstallmentRow): InstallmentRecord => ({
  id: row.id,
  accountId: row.account_id,
  description: row.description,
  total: moneyFromCents(row.total_cents),
  months: row.months,
  firstPayment: dateFromIso(row.first_payment),
  visibility: row.visibility,
});

const installmentRow = (input: InstallmentInput) => ({
  account_id: input.accountId,
  description: input.description,
  total_cents: input.total.cents,
  months: input.months,
  first_payment: input.firstPayment.toISO(),
  visibility: input.visibility,
});

export class SupabaseInstallmentRepository implements InstallmentRepository {
  constructor(private readonly context: SupabaseContext) {}

  async list(): Promise<Result<InstallmentRecord[], DataError>> {
    const { data, error } = await this.context.client
      .from('installment_plans')
      .select(INSTALLMENT_COLUMNS)
      .order('first_payment', { ascending: false });
    if (error) return err(toDataError(error));
    return ok((data as InstallmentRow[]).map(toInstallment));
  }

  async create(input: InstallmentInput): Promise<Result<InstallmentRecord, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const { data, error } = await this.context.client
      .from('installment_plans')
      .insert({ household_id: householdId.value, ...installmentRow(input) })
      .select(INSTALLMENT_COLUMNS)
      .single();
    if (error) return err(toDataError(error));
    return ok(toInstallment(data as InstallmentRow));
  }

  async update(id: string, input: InstallmentInput): Promise<Result<InstallmentRecord, DataError>> {
    const { data, error } = await this.context.client
      .from('installment_plans')
      .update(installmentRow(input))
      .eq('id', id)
      .select(INSTALLMENT_COLUMNS)
      .single();
    if (error) return err(toDataError(error));
    return ok(toInstallment(data as InstallmentRow));
  }

  async remove(id: string): Promise<Result<void, DataError>> {
    const { error } = await this.context.client.from('installment_plans').delete().eq('id', id);
    return error ? err(toDataError(error)) : ok(undefined);
  }
}

// ----------------------------------------------------------------- Suscripciones

export class SupabaseSubscriptionDecisionRepository implements SubscriptionDecisionRepository {
  constructor(private readonly context: SupabaseContext) {}

  async list(): Promise<Result<ReadonlyMap<string, SubscriptionDecision>, DataError>> {
    const { data, error } = await this.context.client
      .from('subscription_decisions')
      .select('merchant_key, status');
    if (error) return err(toDataError(error));
    return ok(
      new Map(
        (data as Array<{ merchant_key: string; status: SubscriptionDecision }>).map((row) => [
          row.merchant_key,
          row.status,
        ]),
      ),
    );
  }

  async decide(
    merchantKey: string,
    decision: SubscriptionDecision,
  ): Promise<Result<void, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const { error } = await this.context.client.from('subscription_decisions').upsert({
      household_id: householdId.value,
      merchant_key: merchantKey,
      status: decision,
      updated_at: new Date().toISOString(),
    });
    return error ? err(toDataError(error)) : ok(undefined);
  }
}

// ----------------------------------------------------------------- Avisos

interface AlertRow {
  id: string;
  rule_id: string;
  severity: AlertSeverity;
  title: string;
  body: string;
  created_at: string;
  read_at: string | null;
}

const ALERTS_LIMIT = 60;

export class SupabaseAlertRepository implements AlertRepository {
  constructor(private readonly context: SupabaseContext) {}

  async list(): Promise<Result<AlertItem[], DataError>> {
    const { data, error } = await this.context.client
      .from('alerts')
      .select('id, rule_id, severity, title, body, created_at, read_at')
      .order('created_at', { ascending: false })
      .limit(ALERTS_LIMIT);
    if (error) return err(toDataError(error));
    return ok(
      (data as AlertRow[]).map((row) => ({
        id: row.id,
        ruleId: row.rule_id,
        severity: row.severity,
        title: row.title,
        body: row.body,
        createdAt: new Date(row.created_at),
        read: row.read_at !== null,
      })),
    );
  }

  async markRead(ids: readonly string[]): Promise<Result<void, DataError>> {
    const { error } = await this.context.client
      .from('alerts')
      .update({ read_at: new Date().toISOString() })
      .in('id', [...ids]);
    return error ? err(toDataError(error)) : ok(undefined);
  }
}

export interface RuleSettingsRow {
  credit_vs_income_percent: number;
  card_limit_percent: number;
  installments_vs_income_percent: number;
  max_subscriptions_per_kind: number;
  payment_reminder_days: number;
  small_spend_cap_cents: number;
  small_spend_max_ticket_cents: number;
}

export const RULE_SETTINGS_COLUMNS =
  'credit_vs_income_percent, card_limit_percent, installments_vs_income_percent, max_subscriptions_per_kind, payment_reminder_days, small_spend_cap_cents, small_spend_max_ticket_cents';

export const toRuleSettings = (row: RuleSettingsRow): RuleSettings => ({
  creditVsIncomePercent: row.credit_vs_income_percent,
  cardLimitPercent: row.card_limit_percent,
  installmentsVsIncomePercent: row.installments_vs_income_percent,
  maxSubscriptionsPerKind: row.max_subscriptions_per_kind,
  paymentReminderDays: row.payment_reminder_days,
  smallSpendCap: moneyFromCents(row.small_spend_cap_cents),
  smallSpendMaxTicket: moneyFromCents(row.small_spend_max_ticket_cents),
});

export class SupabaseRuleSettingsRepository implements RuleSettingsRepository {
  constructor(private readonly context: SupabaseContext) {}

  async get(): Promise<Result<RuleSettings | null, DataError>> {
    const { data, error } = await this.context.client
      .from('rule_settings')
      .select(RULE_SETTINGS_COLUMNS)
      .maybeSingle();
    if (error) return err(toDataError(error));
    return ok(data ? toRuleSettings(data as RuleSettingsRow) : null);
  }

  async save(settings: RuleSettings): Promise<Result<void, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const { error } = await this.context.client.from('rule_settings').upsert({
      household_id: householdId.value,
      credit_vs_income_percent: settings.creditVsIncomePercent,
      card_limit_percent: settings.cardLimitPercent,
      installments_vs_income_percent: settings.installmentsVsIncomePercent,
      max_subscriptions_per_kind: settings.maxSubscriptionsPerKind,
      payment_reminder_days: settings.paymentReminderDays,
      small_spend_cap_cents: settings.smallSpendCap.cents,
      small_spend_max_ticket_cents: settings.smallSpendMaxTicket.cents,
      updated_at: new Date().toISOString(),
    });
    return error ? err(toDataError(error)) : ok(undefined);
  }
}

export class SupabasePushSubscriptionRepository implements PushSubscriptionRepository {
  constructor(private readonly context: SupabaseContext) {}

  async save(subscription: PushSubscriptionInput): Promise<Result<void, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const { error } = await this.context.client
      .from('push_subscriptions')
      .upsert({ household_id: householdId.value, ...subscription }, { onConflict: 'endpoint' });
    return error ? err(toDataError(error)) : ok(undefined);
  }

  async remove(endpoint: string): Promise<Result<void, DataError>> {
    const { error } = await this.context.client
      .from('push_subscriptions')
      .delete()
      .eq('endpoint', endpoint);
    return error ? err(toDataError(error)) : ok(undefined);
  }
}

// ----------------------------------------------------------------- Cumpleaños y calendario

export interface PersonRow {
  id: string;
  name: string;
  relation: string | null;
  birth_month: number;
  birth_day: number;
  birth_year: number | null;
  gift_budget_cents: number | null;
  visibility: Person['visibility'];
}

export const PERSON_COLUMNS =
  'id, name, relation, birth_month, birth_day, birth_year, gift_budget_cents, visibility';

export const toPerson = (row: PersonRow): Person => ({
  id: row.id,
  name: row.name,
  relation: row.relation,
  birthMonth: row.birth_month,
  birthDay: row.birth_day,
  birthYear: row.birth_year,
  giftBudget: row.gift_budget_cents === null ? null : moneyFromCents(row.gift_budget_cents),
  visibility: row.visibility,
});

export class SupabasePersonRepository implements PersonRepository {
  constructor(private readonly context: SupabaseContext) {}

  async list(): Promise<Result<Person[], DataError>> {
    const { data, error } = await this.context.client
      .from('people')
      .select(PERSON_COLUMNS)
      .order('name');
    if (error) return err(toDataError(error));
    return ok((data as PersonRow[]).map(toPerson));
  }

  async save(input: PersonInput, id?: string): Promise<Result<Person, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const row = {
      household_id: householdId.value,
      name: input.name,
      relation: input.relation,
      birth_month: input.birthMonth,
      birth_day: input.birthDay,
      birth_year: input.birthYear,
      gift_budget_cents: input.giftBudget?.cents ?? null,
      visibility: input.visibility,
    };
    const query = id
      ? this.context.client.from('people').update(row).eq('id', id)
      : this.context.client.from('people').insert(row);
    const { data, error } = await query.select(PERSON_COLUMNS).single();
    if (error) return err(toDataError(error));
    return ok(toPerson(data as PersonRow));
  }

  async remove(id: string): Promise<Result<void, DataError>> {
    const { error } = await this.context.client.from('people').delete().eq('id', id);
    return error ? err(toDataError(error)) : ok(undefined);
  }
}

export class SupabaseCalendarLinkRepository implements CalendarLinkRepository {
  constructor(private readonly context: SupabaseContext) {}

  async createToken(): Promise<Result<string, DataError>> {
    const { data, error } = await this.context.client.rpc('create_calendar_token');
    if (error) return err(toDataError(error));
    return ok(data as string);
  }
}
