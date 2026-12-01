import { CalendarDate } from '@nido/domain';
import { describe, expect, it, test } from 'vitest';
import {
  FixedClock,
  InMemoryBudgetRepository,
  InMemoryGoalRepository,
  InMemoryIncomeRepository,
  InMemoryPayScheduleRepository,
  InMemoryTransactionRepository,
  pesos,
  StaticCategoryRepository,
} from '../testing/in-memory';
import {
  AddGoalContribution,
  CreateGoal,
  GetBudgetOverview,
  GetHomeSummary,
  PlanGoal,
  RemoveGoalContribution,
  SavePaySchedule,
  UpdateGoal,
} from './planning-use-cases';

const USER = 'user-1';
const clock = new FixedClock('2026-12-06T12:00:00');

const expense = (
  repo: InMemoryTransactionRepository,
  amount: number,
  categoryId: 'groceries' | 'home' | 'fun',
  when: string,
) =>
  repo.create({
    kind: 'expense',
    amount: pesos(amount),
    occurredAt: new Date(when),
    merchant: 'x',
    categoryId,
    accountId: null,
    note: null,
    status: 'confirmed',
    split: 'personal',
    visibility: 'shared',
    source: 'manual',
  });

const setup = async () => {
  const transactions = new InMemoryTransactionRepository();
  const incomes = new InMemoryIncomeRepository();
  const schedules = new InMemoryPayScheduleRepository();
  const goals = new InMemoryGoalRepository();
  await incomes.save({ name: 'Sueldo David', amount: pesos(8_700), kind: 'fixed' });
  await incomes.save({ name: 'Sueldo pareja', amount: pesos(5_800), kind: 'fixed' });
  await incomes.save({ name: 'Freelance', amount: pesos(1_200), kind: 'variable' });
  await expense(transactions, 2_900, 'home', '2026-12-01T10:00:00');
  await expense(transactions, 1_180, 'groceries', '2026-12-04T10:00:00');
  await expense(transactions, 2_000, 'fun', '2026-11-20T10:00:00'); // periodo anterior
  return { transactions, incomes, schedules, goals };
};

describe('Inicio', () => {
  it('calcula lo disponible de la quincena con 15 y último por defecto', async () => {
    const deps = await setup();
    const summary = await new GetHomeSummary({ ...deps, clock }).execute(USER);
    if (!summary.ok) throw new Error(summary.error.message);
    expect(summary.value.period.range.start.toISO()).toBe('2026-11-30');
    expect(summary.value.periodIncome.toPesos()).toBe(14_500);
    expect(summary.value.spent.toPesos()).toBe(4_080);
    expect(summary.value.available.toPesos()).toBe(10_420);
    expect(summary.value.daysLeft).toBe(9);
    expect(summary.value.dailyAllowance.toPesos()).toBeCloseTo(1157.78, 2);
  });

  it('usa el calendario de pago que la persona configuró', async () => {
    const deps = await setup();
    await new SavePaySchedule(deps.schedules, new FixedClock('2026-11-01T12:00:00')).execute({
      frequency: 'semi_monthly',
      days: [10, 25],
      anchorDate: null,
      nonWorkingDayPolicy: 'keep',
    });
    const summary = await new GetHomeSummary({ ...deps, clock }).execute(USER);
    if (!summary.ok) throw new Error(summary.error.message);
    expect(summary.value.period.range.start.toISO()).toBe('2026-11-25');
    expect(summary.value.period.range.end.toISO()).toBe('2026-12-09');
  });
});

describe('cambio de calendario de pago', () => {
  it('cierra el calendario anterior el día previo y abre el nuevo', async () => {
    const schedules = new InMemoryPayScheduleRepository();
    const save = (today: string, days: number[]) =>
      new SavePaySchedule(schedules, new FixedClock(`${today}T09:00:00`)).execute({
        frequency: 'semi_monthly',
        days,
        anchorDate: null,
        nonWorkingDayPolicy: 'keep',
      });
    await save('2026-01-01', [15, 31]);
    await save('2027-01-05', [10, 25]);
    expect(schedules.items.map((s) => [s.record.effectiveFrom, s.record.effectiveTo])).toEqual([
      ['2026-01-01', '2027-01-04'],
      ['2027-01-05', null],
    ]);
  });
});

describe('Presupuesto', () => {
  it('sugiere 40/30/30 cuando aún no hay presupuesto y suma lo gastado por concepto', async () => {
    const deps = await setup();
    const overview = await new GetBudgetOverview({
      ...deps,
      budget: new InMemoryBudgetRepository(),
      categories: new StaticCategoryRepository(),
      clock,
    }).execute(USER);
    if (!overview.ok) throw new Error(overview.error.message);
    expect(overview.value.isSuggested).toBe(true);
    const fixed = overview.value.concepts.find((c) => c.concept === 'fixed');
    const variable = overview.value.concepts.find((c) => c.concept === 'variable');
    expect(fixed?.assigned.toPesos()).toBe(5_075);
    expect(fixed?.spent.toPesos()).toBe(2_900);
    expect(variable?.spent.toPesos()).toBe(1_180);
  });
});

describe('Metas', () => {
  it('valida anticipos y fecha', async () => {
    const goals = new InMemoryGoalRepository();
    const base = {
      name: 'Playa',
      target: pesos(32_000),
      saved: pesos(6_000),
      dueDate: CalendarDate.parse('2027-08-14'),
      scope: 'shared' as const,
      project: null,
    };
    const tooBig = await new CreateGoal(goals, clock).execute({
      ...base,
      milestones: [
        { label: 'Anticipo', amount: pesos(40_000), dueDate: CalendarDate.parse('2027-03-15') },
      ],
    });
    expect(tooBig.ok).toBe(false);
    const past = await new CreateGoal(goals, clock).execute({
      ...base,
      dueDate: CalendarDate.parse('2026-01-01'),
      milestones: [],
    });
    expect(past.ok).toBe(false);
  });

  it('planea la meta con las quincenas de la persona', async () => {
    const goals = new InMemoryGoalRepository();
    const created = await new CreateGoal(goals, new FixedClock('2026-11-30T12:00:00')).execute({
      name: 'Playa',
      target: pesos(32_000),
      saved: pesos(6_000),
      dueDate: CalendarDate.parse('2027-08-14'),
      scope: 'shared',
      project: null,
      milestones: [
        {
          label: 'Anticipo hotel',
          amount: pesos(8_000),
          dueDate: CalendarDate.parse('2027-03-15'),
        },
      ],
    });
    if (!created.ok) throw new Error(created.error.message);
    const planned = await new PlanGoal({
      goals,
      schedules: new InMemoryPayScheduleRepository(),
      clock: new FixedClock('2026-11-30T12:00:00'),
    }).execute(created.value.id, USER);
    if (!planned.ok) throw new Error(planned.error.message);
    expect(planned.value.progress).toBeCloseTo(0.1875);
    // Con ajuste a día hábil anterior hay 16 quincenas hasta el 14 de agosto.
    expect(planned.value.plan?.periods).toBe(16);
    expect(planned.value.plan?.perPeriod.toPesos()).toBe(1_625);
  });
});

describe('corregir metas', () => {
  const input = {
    name: 'Playa',
    target: pesos(30_000),
    saved: pesos(0),
    dueDate: CalendarDate.parse('2027-08-14'),
    scope: 'shared' as const,
    project: null,
    milestones: [],
  };

  test('corrige monto y fecha sin perder lo ahorrado', async () => {
    const goals = new InMemoryGoalRepository();
    const created = await new CreateGoal(goals, clock).execute(input);
    if (!created.ok) throw new Error('seed');
    await new AddGoalContribution(goals, clock).execute(created.value.id, pesos(2_000));
    const updated = await new UpdateGoal(goals, clock).execute(created.value.id, {
      ...input,
      target: pesos(40_000),
      dueDate: CalendarDate.parse('2027-12-20'),
    });
    expect(updated.ok && updated.value.target.toPesos()).toBe(40_000);
    expect(updated.ok && updated.value.saved.toPesos()).toBe(2_000);
  });

  test('no acepta una fecha pasada al corregir', async () => {
    const goals = new InMemoryGoalRepository();
    const created = await new CreateGoal(goals, clock).execute(input);
    if (!created.ok) throw new Error('seed');
    const updated = await new UpdateGoal(goals, clock).execute(created.value.id, {
      ...input,
      dueDate: CalendarDate.parse('2026-01-01'),
    });
    expect(updated.ok).toBe(false);
  });

  test('quitar un aporte equivocado descuenta lo ahorrado', async () => {
    const goals = new InMemoryGoalRepository();
    const created = await new CreateGoal(goals, clock).execute(input);
    if (!created.ok) throw new Error('seed');
    await new AddGoalContribution(goals, clock).execute(created.value.id, pesos(20_000));
    const [wrong] = goals.items[0]?.contributions ?? [];
    if (!wrong) throw new Error('sin aporte');
    await new RemoveGoalContribution(goals).execute(wrong.id);
    expect(goals.items[0]?.saved.toPesos()).toBe(0);
    expect(goals.items[0]?.contributions).toHaveLength(0);
  });
});
