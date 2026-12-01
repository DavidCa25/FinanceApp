import type {
  BudgetRepository,
  DataError,
  Goal,
  GoalChanges,
  GoalInput,
  GoalRepository,
  Income,
  IncomeInput,
  IncomeRepository,
  MemberPaySchedule,
  PayScheduleRepository,
} from '@nido/application';
import {
  type BudgetConcept,
  type CalendarDate,
  err,
  isBudgetConcept,
  type Money,
  ok,
  type PayFrequency,
  type PayScheduleRecord,
  type Result,
} from '@nido/domain';
import { dateFromIso, moneyFromCents } from './mappers';
import { type SupabaseContext, toDataError } from './supabase-context';

// ------------------------------------------------------------------ Días de pago

export interface PayScheduleRow {
  id: string;
  user_id: string;
  frequency: PayFrequency;
  days: number[] | null;
  anchor_date: string | null;
  non_working_day_policy: PayScheduleRecord['nonWorkingDayPolicy'];
  effective_from: string;
  effective_to: string | null;
}

export const PAY_SCHEDULE_COLUMNS =
  'id, user_id, frequency, days, anchor_date, non_working_day_policy, effective_from, effective_to';

export const toMemberSchedule = (row: PayScheduleRow): MemberPaySchedule => ({
  id: row.id,
  userId: row.user_id,
  record: {
    frequency: row.frequency,
    days: row.days,
    anchorDate: row.anchor_date,
    nonWorkingDayPolicy: row.non_working_day_policy,
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to,
  },
});

export class SupabasePayScheduleRepository implements PayScheduleRepository {
  constructor(private readonly context: SupabaseContext) {}

  async listHousehold(): Promise<Result<MemberPaySchedule[], DataError>> {
    const { data, error } = await this.context.client
      .from('pay_schedules')
      .select(PAY_SCHEDULE_COLUMNS)
      .order('effective_from');
    if (error) return err(toDataError(error));
    return ok((data as PayScheduleRow[]).map(toMemberSchedule));
  }

  async replaceMine(
    record: PayScheduleRecord,
    closePreviousOn: CalendarDate,
  ): Promise<Result<void, DataError>> {
    const [user, householdId] = await Promise.all([
      this.context.userId(),
      this.context.householdId(),
    ]);
    if (!user.ok) return user;
    if (!householdId.ok) return householdId;
    const client = this.context.client;
    const closeOn = closePreviousOn.toISO();

    // Un calendario que empezó hoy (o después) se reemplaza; uno anterior se cierra para conservar historial.
    const removed = await client
      .from('pay_schedules')
      .delete()
      .eq('user_id', user.value)
      .is('effective_to', null)
      .gt('effective_from', closeOn);
    if (removed.error) return err(toDataError(removed.error));
    const closed = await client
      .from('pay_schedules')
      .update({ effective_to: closeOn })
      .eq('user_id', user.value)
      .is('effective_to', null);
    if (closed.error) return err(toDataError(closed.error));

    const { error } = await client.from('pay_schedules').insert({
      household_id: householdId.value,
      frequency: record.frequency,
      days: record.days,
      anchor_date: record.anchorDate,
      non_working_day_policy: record.nonWorkingDayPolicy,
      effective_from: record.effectiveFrom,
      effective_to: record.effectiveTo,
    });
    return error ? err(toDataError(error)) : ok(undefined);
  }
}

// ------------------------------------------------------------------ Ingresos

export interface IncomeRow {
  id: string;
  user_id: string;
  name: string;
  amount_cents: number;
  kind: Income['kind'];
}

export const INCOME_COLUMNS = 'id, user_id, name, amount_cents, kind';

export const toIncome = (row: IncomeRow): Income => ({
  id: row.id,
  userId: row.user_id,
  name: row.name,
  amount: moneyFromCents(row.amount_cents),
  kind: row.kind,
});

export class SupabaseIncomeRepository implements IncomeRepository {
  constructor(private readonly context: SupabaseContext) {}

  async listHousehold(): Promise<Result<Income[], DataError>> {
    const { data, error } = await this.context.client
      .from('incomes')
      .select(INCOME_COLUMNS)
      .order('created_at');
    if (error) return err(toDataError(error));
    return ok((data as IncomeRow[]).map(toIncome));
  }

  async save(input: IncomeInput, id?: string): Promise<Result<Income, DataError>> {
    const row = { name: input.name, amount_cents: input.amount.cents, kind: input.kind };
    const client = this.context.client;
    if (id) {
      const { data, error } = await client
        .from('incomes')
        .update(row)
        .eq('id', id)
        .select()
        .single();
      return error ? err(toDataError(error)) : ok(toIncome(data as IncomeRow));
    }
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const { data, error } = await client
      .from('incomes')
      .insert({ ...row, household_id: householdId.value })
      .select()
      .single();
    return error ? err(toDataError(error)) : ok(toIncome(data as IncomeRow));
  }

  async remove(id: string): Promise<Result<void, DataError>> {
    const { error } = await this.context.client.from('incomes').delete().eq('id', id);
    return error ? err(toDataError(error)) : ok(undefined);
  }
}

// ------------------------------------------------------------------ Presupuesto

export class SupabaseBudgetRepository implements BudgetRepository {
  constructor(private readonly context: SupabaseContext) {}

  async getAllocations(): Promise<Result<Partial<Record<BudgetConcept, Money>>, DataError>> {
    const { data, error } = await this.context.client
      .from('budget_allocations')
      .select('concept, amount_cents');
    if (error) return err(toDataError(error));
    const allocations: Partial<Record<BudgetConcept, Money>> = {};
    for (const row of data)
      if (isBudgetConcept(row.concept)) allocations[row.concept] = moneyFromCents(row.amount_cents);
    return ok(allocations);
  }

  async saveAllocations(
    allocations: Partial<Record<BudgetConcept, Money>>,
  ): Promise<Result<void, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const rows = Object.entries(allocations).map(([concept, amount]) => ({
      household_id: householdId.value,
      concept,
      amount_cents: (amount as Money).cents,
    }));
    const { error } = await this.context.client.from('budget_allocations').upsert(rows);
    return error ? err(toDataError(error)) : ok(undefined);
  }
}

// ------------------------------------------------------------------ Metas

export interface GoalRow {
  id: string;
  created_by: string;
  name: string;
  target_cents: number;
  due_date: string;
  scope: Goal['scope'];
  project: string | null;
  goal_milestones: Array<{ id: string; label: string; amount_cents: number; due_date: string }>;
  goal_contributions: Array<{
    id: string;
    amount_cents: number;
    contributed_on: string;
    created_by: string;
  }>;
}

export const GOAL_COLUMNS =
  'id, created_by, name, target_cents, due_date, scope, project, goal_milestones(id, label, amount_cents, due_date), goal_contributions(id, amount_cents, contributed_on, created_by)';

export const toGoal = (row: GoalRow): Goal => ({
  id: row.id,
  createdBy: row.created_by,
  name: row.name,
  target: moneyFromCents(row.target_cents),
  saved: moneyFromCents(
    row.goal_contributions.reduce(
      (sum, contribution) => sum + Number(contribution.amount_cents),
      0,
    ),
  ),
  dueDate: dateFromIso(row.due_date),
  scope: row.scope,
  project: row.project,
  contributions: row.goal_contributions
    .map((contribution) => ({
      id: contribution.id,
      amount: moneyFromCents(contribution.amount_cents),
      on: dateFromIso(contribution.contributed_on),
      createdBy: contribution.created_by,
    }))
    .sort((a, b) => b.on.compareTo(a.on)),
  milestones: row.goal_milestones
    .map((milestone) => ({
      id: milestone.id,
      label: milestone.label,
      amount: moneyFromCents(milestone.amount_cents),
      dueDate: dateFromIso(milestone.due_date),
    }))
    .sort((a, b) => a.dueDate.compareTo(b.dueDate)),
});

export class SupabaseGoalRepository implements GoalRepository {
  constructor(private readonly context: SupabaseContext) {}

  async list(): Promise<Result<Goal[], DataError>> {
    const { data, error } = await this.context.client
      .from('goals')
      .select(GOAL_COLUMNS)
      .is('archived_at', null)
      .order('due_date');
    if (error) return err(toDataError(error));
    return ok((data as unknown as GoalRow[]).map(toGoal));
  }

  async findById(id: string): Promise<Result<Goal, DataError>> {
    const { data, error } = await this.context.client
      .from('goals')
      .select(GOAL_COLUMNS)
      .eq('id', id)
      .single();
    if (error) return err(toDataError(error));
    return ok(toGoal(data as unknown as GoalRow));
  }

  async create(input: GoalInput): Promise<Result<Goal, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const client = this.context.client;
    const { data, error } = await client
      .from('goals')
      .insert({
        household_id: householdId.value,
        name: input.name,
        target_cents: input.target.cents,
        due_date: input.dueDate.toISO(),
        scope: input.scope,
        project: input.project,
      })
      .select('id')
      .single();
    if (error) return err(toDataError(error));

    const milestones = await this.insertMilestones(data.id, input.milestones);
    if (!milestones.ok) return milestones;
    if (input.saved.cents > 0) {
      const saved = await client
        .from('goal_contributions')
        .insert({ goal_id: data.id, amount_cents: input.saved.cents });
      if (saved.error) return err(toDataError(saved.error));
    }
    return this.findById(data.id);
  }

  async addContribution(
    goalId: string,
    amount: Money,
    on: CalendarDate,
  ): Promise<Result<void, DataError>> {
    const { error } = await this.context.client
      .from('goal_contributions')
      .insert({ goal_id: goalId, amount_cents: amount.cents, contributed_on: on.toISO() });
    return error ? err(toDataError(error)) : ok(undefined);
  }

  async update(id: string, input: GoalChanges): Promise<Result<Goal, DataError>> {
    const client = this.context.client;
    const { error } = await client
      .from('goals')
      .update({
        name: input.name,
        target_cents: input.target.cents,
        due_date: input.dueDate.toISO(),
        scope: input.scope,
        project: input.project,
      })
      .eq('id', id);
    if (error) return err(toDataError(error));
    const cleared = await client.from('goal_milestones').delete().eq('goal_id', id);
    if (cleared.error) return err(toDataError(cleared.error));
    const milestones = await this.insertMilestones(id, input.milestones);
    if (!milestones.ok) return milestones;
    return this.findById(id);
  }

  async removeContribution(contributionId: string): Promise<Result<void, DataError>> {
    const { error } = await this.context.client
      .from('goal_contributions')
      .delete()
      .eq('id', contributionId);
    return error ? err(toDataError(error)) : ok(undefined);
  }

  private async insertMilestones(
    goalId: string,
    milestones: GoalChanges['milestones'],
  ): Promise<Result<void, DataError>> {
    if (milestones.length === 0) return ok(undefined);
    const { error } = await this.context.client.from('goal_milestones').insert(
      milestones.map((milestone) => ({
        goal_id: goalId,
        label: milestone.label,
        amount_cents: milestone.amount.cents,
        due_date: milestone.dueDate.toISO(),
      })),
    );
    return error ? err(toDataError(error)) : ok(undefined);
  }

  async archive(id: string): Promise<Result<void, DataError>> {
    const { error } = await this.context.client
      .from('goals')
      .update({ archived_at: new Date().toISOString() })
      .eq('id', id);
    return error ? err(toDataError(error)) : ok(undefined);
  }
}
