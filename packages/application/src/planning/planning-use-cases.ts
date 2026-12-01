import {
  type BudgetAllocation,
  type BudgetConcept,
  budgetProgress,
  type CalendarDate,
  type ConceptProgress,
  daysLeftInPeriod,
  err,
  type GoalPlan,
  Money,
  ok,
  type PayPeriod,
  type PayScheduleRecord,
  planGoal,
  type Result,
  suggestAllocation,
} from '@nido/domain';
import type { Clock } from '../shared/clock';
import { type DataError, validationError } from '../shared/errors';
import type {
  CategoryRepository,
  Transaction,
  TransactionRepository,
} from '../transactions/transaction';
import { periodFor, schedulesFor } from './pay-period-service';
import type {
  BudgetRepository,
  Goal,
  GoalChanges,
  GoalInput,
  GoalRepository,
  Income,
  IncomeInput,
  IncomeRepository,
  PayScheduleRepository,
} from './planning';

const MAX_NAME_LENGTH = 60;

const sumMoney = (amounts: readonly Money[]): Money =>
  amounts.reduce((total, amount) => total.add(amount), Money.zero());

/** Gasto neto: compras menos devoluciones. */
const expensesIn = (transactions: readonly Transaction[]): Money => {
  const total = (kind: Transaction['kind']) =>
    sumMoney(transactions.filter((t) => t.kind === kind).map((t) => t.amount));
  return total('expense').subtract(total('refund'));
};

const periodBounds = (period: PayPeriod): { from: Date; to: Date } => ({
  from: new Date(`${period.range.start.toISO()}T00:00:00`),
  to: new Date(`${period.range.end.toISO()}T23:59:59.999`),
});

// --------------------------------------------------------------- Días de pago e ingresos

export class SavePaySchedule {
  constructor(
    private readonly schedules: PayScheduleRepository,
    private readonly clock: Clock,
  ) {}

  /** Nuevo calendario vigente desde hoy (ej. cambio de trabajo); el anterior queda en el historial. */
  execute(
    record: Omit<PayScheduleRecord, 'effectiveFrom' | 'effectiveTo'>,
  ): Promise<Result<void, DataError>> {
    const today = this.clock.today();
    return this.schedules.replaceMine(
      { ...record, effectiveFrom: today.toISO(), effectiveTo: null },
      today.addDays(-1),
    );
  }
}

/** Calendario de pago vigente de la persona (o `null` si usa el de por defecto). */
export class GetMyPaySchedule {
  constructor(private readonly schedules: PayScheduleRepository) {}

  async execute(userId: string): Promise<Result<PayScheduleRecord | null, DataError>> {
    const all = await this.schedules.listHousehold();
    if (!all.ok) return all;
    const current = all.value.find(
      (schedule) => schedule.userId === userId && schedule.record.effectiveTo === null,
    );
    return ok(current?.record ?? null);
  }
}

export class ListIncomes {
  constructor(private readonly incomes: IncomeRepository) {}

  execute(): Promise<Result<Income[], DataError>> {
    return this.incomes.listHousehold();
  }
}

export class SaveIncome {
  constructor(private readonly incomes: IncomeRepository) {}

  async execute(input: IncomeInput, id?: string): Promise<Result<Income, DataError>> {
    const name = input.name.trim();
    if (name.length === 0 || name.length > MAX_NAME_LENGTH)
      return err(validationError('Ponle nombre al ingreso.'));
    if (input.amount.cents <= 0) return err(validationError('El ingreso debe ser mayor a cero.'));
    return this.incomes.save({ ...input, name }, id);
  }
}

export class RemoveIncome {
  constructor(private readonly incomes: IncomeRepository) {}

  execute(id: string): Promise<Result<void, DataError>> {
    return this.incomes.remove(id);
  }
}

// --------------------------------------------------------------- Presupuesto

export interface BudgetOverview {
  readonly period: PayPeriod;
  readonly periodIncome: Money;
  readonly isSuggested: boolean;
  readonly concepts: readonly ConceptProgress[];
}

export class GetBudgetOverview {
  constructor(
    private readonly deps: {
      readonly budget: BudgetRepository;
      readonly incomes: IncomeRepository;
      readonly schedules: PayScheduleRepository;
      readonly transactions: TransactionRepository;
      readonly categories: CategoryRepository;
      readonly clock: Clock;
    },
  ) {}

  async execute(userId: string): Promise<Result<BudgetOverview, DataError>> {
    const [allocations, incomes, schedules, categories] = await Promise.all([
      this.deps.budget.getAllocations(),
      this.deps.incomes.listHousehold(),
      this.deps.schedules.listHousehold(),
      this.deps.categories.list(),
    ]);
    if (!allocations.ok) return allocations;
    if (!incomes.ok) return incomes;
    if (!schedules.ok) return schedules;
    if (!categories.ok) return categories;

    const period = periodFor(schedulesFor(schedules.value, userId), this.deps.clock.today());
    const transactions = await this.deps.transactions.list({
      status: 'confirmed',
      ...periodBounds(period),
    });
    if (!transactions.ok) return transactions;

    const periodIncome = sumMoney(
      incomes.value.filter((income) => income.kind === 'fixed').map((income) => income.amount),
    );
    const conceptOf = new Map(categories.value.map((category) => [category.id, category.concept]));
    const spent: Partial<Record<BudgetConcept, Money>> = {};
    for (const transaction of transactions.value) {
      if (transaction.kind !== 'expense') continue;
      const concept =
        (transaction.categoryId && conceptOf.get(transaction.categoryId)) || 'variable';
      spent[concept] = (spent[concept] ?? Money.zero()).add(transaction.amount);
    }

    const hasAllocations = Object.keys(allocations.value).length > 0;
    let assigned: Partial<BudgetAllocation> = allocations.value;
    if (!hasAllocations) {
      const suggestion = suggestAllocation(periodIncome);
      assigned = suggestion.ok ? suggestion.value : {};
    }

    return ok({
      period,
      periodIncome,
      isSuggested: !hasAllocations,
      concepts: budgetProgress(assigned, spent),
    });
  }
}

export class SaveBudget {
  constructor(private readonly budget: BudgetRepository) {}

  execute(allocations: Partial<Record<BudgetConcept, Money>>): Promise<Result<void, DataError>> {
    const negative = Object.values(allocations).some((amount) => amount.isNegative());
    if (negative)
      return Promise.resolve(err(validationError('Los montos no pueden ser negativos.')));
    return this.budget.saveAllocations(allocations);
  }
}

// --------------------------------------------------------------- Metas

export class ListGoals {
  constructor(private readonly goals: GoalRepository) {}

  execute(): Promise<Result<Goal[], DataError>> {
    return this.goals.list();
  }
}

/** Reglas que debe cumplir una meta, nueva o corregida. */
const validateGoal = (input: GoalChanges, today: CalendarDate): DataError | null => {
  const name = input.name.trim();
  if (name.length === 0 || name.length > MAX_NAME_LENGTH)
    return validationError('Ponle nombre a la meta.');
  if (input.target.cents <= 0) return validationError('La meta debe ser mayor a cero.');
  if (!input.dueDate.isAfter(today)) return validationError('La fecha de la meta debe ser futura.');
  const milestonesTotal = input.milestones.reduce(
    (total, milestone) => total + milestone.amount.cents,
    0,
  );
  if (milestonesTotal > input.target.cents)
    return validationError('Los anticipos no pueden sumar más que la meta.');
  if (input.milestones.some((milestone) => milestone.dueDate.isAfter(input.dueDate)))
    return validationError('Los anticipos deben ser antes de la fecha de la meta.');
  return null;
};

export class CreateGoal {
  constructor(
    private readonly goals: GoalRepository,
    private readonly clock: Clock,
  ) {}

  async execute(input: GoalInput): Promise<Result<Goal, DataError>> {
    const invalid = validateGoal(input, this.clock.today());
    if (invalid) return err(invalid);
    return this.goals.create({ ...input, name: input.name.trim() });
  }
}

/** Corrige nombre, monto, fecha o anticipos de una meta. */
export class UpdateGoal {
  constructor(
    private readonly goals: GoalRepository,
    private readonly clock: Clock,
  ) {}

  async execute(id: string, input: GoalChanges): Promise<Result<Goal, DataError>> {
    const invalid = validateGoal(input, this.clock.today());
    if (invalid) return err(invalid);
    return this.goals.update(id, { ...input, name: input.name.trim() });
  }
}

/** Quita un aporte capturado por error. */
export class RemoveGoalContribution {
  constructor(private readonly goals: GoalRepository) {}
  execute(contributionId: string) {
    return this.goals.removeContribution(contributionId);
  }
}

/** Archiva una meta (cumplida o que ya no aplica); su historial se conserva. */
export class ArchiveGoal {
  constructor(private readonly goals: GoalRepository) {}
  execute(id: string) {
    return this.goals.archive(id);
  }
}

export class AddGoalContribution {
  constructor(
    private readonly goals: GoalRepository,
    private readonly clock: Clock,
  ) {}

  execute(goalId: string, amount: Money): Promise<Result<void, DataError>> {
    if (amount.isZero())
      return Promise.resolve(err(validationError('El aporte no puede ser cero.')));
    return this.goals.addContribution(goalId, amount, this.clock.today());
  }
}

export interface GoalWithPlan {
  readonly goal: Goal;
  readonly plan: GoalPlan | null;
  readonly progress: number;
}

const progressOf = (goal: Goal): number =>
  Math.min(1, Math.max(0, goal.saved.cents / goal.target.cents));

export const planForGoal = (
  goal: Goal,
  paydaysUntil: (end: CalendarDate) => CalendarDate[],
  today: CalendarDate,
): GoalWithPlan => {
  const plan = planGoal({
    target: goal.target,
    saved: goal.saved,
    paydays: paydaysUntil(goal.dueDate),
    milestones: goal.milestones.filter((milestone) => milestone.dueDate.isAfter(today)),
  });
  return { goal, plan: plan.ok ? plan.value : null, progress: progressOf(goal) };
};

export class PlanGoal {
  constructor(
    private readonly deps: {
      readonly goals: GoalRepository;
      readonly schedules: PayScheduleRepository;
      readonly clock: Clock;
    },
  ) {}

  async execute(goalId: string, userId: string): Promise<Result<GoalWithPlan, DataError>> {
    const [goal, schedules] = await Promise.all([
      this.deps.goals.findById(goalId),
      this.deps.schedules.listHousehold(),
    ]);
    if (!goal.ok) return goal;
    if (!schedules.ok) return schedules;
    const today = this.deps.clock.today();
    const mySchedules = schedulesFor(schedules.value, userId);
    const paydaysUntil = (end: CalendarDate) =>
      mySchedules.flatMap((schedule) => schedule.paydaysIn({ start: today.addDays(1), end }));
    return ok(planForGoal(goal.value, paydaysUntil, today));
  }
}

/** Todas las metas con cuánto apartar por día de pago. */
export class ListGoalPlans {
  constructor(
    private readonly deps: {
      readonly goals: GoalRepository;
      readonly schedules: PayScheduleRepository;
      readonly clock: Clock;
    },
  ) {}

  async execute(userId: string): Promise<Result<GoalWithPlan[], DataError>> {
    const [goals, schedules] = await Promise.all([
      this.deps.goals.list(),
      this.deps.schedules.listHousehold(),
    ]);
    if (!goals.ok) return goals;
    if (!schedules.ok) return schedules;
    const today = this.deps.clock.today();
    const mySchedules = schedulesFor(schedules.value, userId);
    const paydaysUntil = (end: CalendarDate) =>
      mySchedules.flatMap((schedule) => schedule.paydaysIn({ start: today.addDays(1), end }));
    return ok(goals.value.map((goal) => planForGoal(goal, paydaysUntil, today)));
  }
}

// --------------------------------------------------------------- Inicio

export interface HomeSummary {
  readonly period: PayPeriod;
  readonly daysLeft: number;
  readonly periodIncome: Money;
  readonly spent: Money;
  readonly available: Money;
  /** Cuánto se puede gastar por día para llegar al siguiente pago. */
  readonly dailyAllowance: Money;
  readonly pendingCount: number;
  readonly goals: readonly GoalWithPlan[];
}

const HOME_GOALS_LIMIT = 3;

export class GetHomeSummary {
  constructor(
    private readonly deps: {
      readonly transactions: TransactionRepository;
      readonly incomes: IncomeRepository;
      readonly schedules: PayScheduleRepository;
      readonly goals: GoalRepository;
      readonly clock: Clock;
    },
  ) {}

  async execute(userId: string): Promise<Result<HomeSummary, DataError>> {
    const today = this.deps.clock.today();
    const [schedules, incomes, goals, pending] = await Promise.all([
      this.deps.schedules.listHousehold(),
      this.deps.incomes.listHousehold(),
      this.deps.goals.list(),
      this.deps.transactions.list({ status: 'pending' }),
    ]);
    if (!schedules.ok) return schedules;
    if (!incomes.ok) return incomes;
    if (!goals.ok) return goals;
    if (!pending.ok) return pending;

    const mySchedules = schedulesFor(schedules.value, userId);
    const period = periodFor(mySchedules, today);
    const confirmed = await this.deps.transactions.list({
      status: 'confirmed',
      ...periodBounds(period),
    });
    if (!confirmed.ok) return confirmed;

    const periodIncome = sumMoney(
      incomes.value.filter((income) => income.kind === 'fixed').map((income) => income.amount),
    );
    const spent = expensesIn(confirmed.value);
    const available = periodIncome.subtract(spent);
    const daysLeft = daysLeftInPeriod(period, today);
    const dailyAllowance = available.isNegative()
      ? Money.zero()
      : available.multiply(1 / Math.max(1, daysLeft));
    const paydaysUntil = (end: CalendarDate) =>
      mySchedules.flatMap((schedule) => schedule.paydaysIn({ start: today.addDays(1), end }));

    return ok({
      period,
      daysLeft,
      periodIncome,
      spent,
      available,
      dailyAllowance,
      pendingCount: pending.value.length,
      goals: [...goals.value]
        .sort((a, b) => a.dueDate.compareTo(b.dueDate))
        .slice(0, HOME_GOALS_LIMIT)
        .map((goal) => planForGoal(goal, paydaysUntil, today)),
    });
  }
}
