import { type DailyTip, ok } from '@nido/domain';
import { describe, expect, it } from 'vitest';
import { GetCoupleBalance, RecordSettlement } from '../couple/couple-use-cases';
import { RunDailyJob } from '../jobs/run-daily-job';
import {
  FixedClock,
  InMemoryAccountRepository,
  InMemoryAnnualExpenseRepository,
  InMemoryBudgetRepository,
  InMemoryHouseholdRepository,
  InMemoryIncomeRepository,
  InMemoryInstallmentRepository,
  InMemoryInvestmentRepository,
  InMemoryLoanRepository,
  InMemoryNetWorthHistoryRepository,
  InMemoryPayScheduleRepository,
  InMemoryPersonRepository,
  InMemoryRuleSettingsRepository,
  InMemorySettlementRepository,
  InMemorySubscriptionDecisionRepository,
  InMemoryTipRepository,
  InMemoryTransactionRepository,
  pesos,
  StaticCategoryRepository,
} from '../testing/in-memory';
import type { NewTransaction } from '../transactions/transaction';
import {
  GetAguinaldoPlans,
  GetAnnualPlan,
  GetDeductibles,
  GetNetWorth,
} from '../wealth/wealth-use-cases';
import type { AdvisorData } from './advisor';
import { AnswerTip, GetAdvisorOverview, GetTodayTip } from './advisor-use-cases';

const clock = new FixedClock('2026-12-08T12:00:00');

const expense = (
  overrides: Partial<NewTransaction> & { paidBy?: string } = {},
): NewTransaction => ({
  kind: 'expense',
  amount: pesos(100),
  occurredAt: new Date('2026-12-05T12:00:00'),
  merchant: 'Superama',
  categoryId: 'groceries',
  accountId: null,
  note: null,
  status: 'confirmed',
  split: 'personal',
  visibility: 'shared',
  source: 'manual',
  ...overrides,
});

const buildRepos = () => ({
  households: new InMemoryHouseholdRepository(),
  schedules: new InMemoryPayScheduleRepository(),
  incomes: new InMemoryIncomeRepository(),
  accounts: new InMemoryAccountRepository(),
  transactions: new InMemoryTransactionRepository(),
  installments: new InMemoryInstallmentRepository(),
  ruleSettings: new InMemoryRuleSettingsRepository(),
  subscriptionDecisions: new InMemorySubscriptionDecisionRepository(),
  investments: new InMemoryInvestmentRepository(),
  loans: new InMemoryLoanRepository(),
  categories: new StaticCategoryRepository(),
  budget: new InMemoryBudgetRepository(),
  clock,
});

describe('saldo entre la pareja', () => {
  it('David pagó el súper a la mitad; la pareja le debe hasta que le paga', async () => {
    const repos = buildRepos();
    await repos.households.create('Casa');
    const household = repos.households.household;
    if (!household) throw new Error('hogar');
    repos.households.household = {
      ...household,
      members: [...household.members, { userId: 'user-2', displayName: 'Ana', role: 'member' }],
    };
    await repos.transactions.create(expense({ amount: pesos(1_000), split: 'equal' }));
    const settlements = new InMemorySettlementRepository();
    const balance = new GetCoupleBalance({ ...repos, settlements });
    const before = await balance.execute();
    expect(before.ok && before.value.balance).toMatchObject({
      debtor: 'user-2',
      creditor: 'user-1',
    });
    expect(before.ok && before.value.balance.amount.cents).toBe(50_000);

    await new RecordSettlement(settlements, clock).execute({
      fromUser: 'user-2',
      toUser: 'user-1',
      amount: pesos(500),
    });
    const after = await balance.execute();
    expect(after.ok && after.value.balance.debtor).toBeNull();
  });
});

describe('planeación', () => {
  it('gastos anuales, aguinaldo y patrimonio con datos del hogar', async () => {
    const repos = buildRepos();
    const annual = new InMemoryAnnualExpenseRepository();
    await annual.save({ name: 'Predial', amount: pesos(2_400), month: 1, day: 31 });
    const plan = await new GetAnnualPlan({
      annual,
      schedules: repos.schedules,
      people: new InMemoryPersonRepository(),
      clock,
    }).execute('user-1');
    expect(plan.ok && plan.value.plans[0]?.paydaysLeft).toBe(4);
    expect(plan.ok && plan.value.perPaydayTotal.cents).toBe(60_000);

    await repos.accounts.create({
      kind: 'debit',
      name: 'Nómina',
      visibility: 'shared',
      currentBalance: pesos(10_000),
    });
    const card = await repos.accounts.create({
      kind: 'credit',
      name: 'Invex',
      visibility: 'shared',
      annualRatePercent: 70,
    });
    if (!card.ok) throw new Error('tarjeta');
    await repos.transactions.create(
      expense({ amount: pesos(4_000), accountId: card.value.id, categoryId: 'shopping' }),
    );
    await repos.transactions.create(expense({ amount: pesos(9_000), categoryId: 'home' }));

    const plans = await new GetAguinaldoPlans({ ...repos, annual }).execute(pesos(20_000));
    const debtFree = plans.ok
      ? plans.value.find((candidate) => candidate.id === 'debt-free')
      : undefined;
    expect(debtFree?.lines.slice(0, 2).map((line) => [line.label, line.amount.cents])).toEqual([
      ['Cuesta de enero', 240_000],
      ['Pagar Invex', 400_000],
    ]);

    await repos.investments.save({
      name: 'CETES',
      kind: 'cetes',
      currentValue: pesos(25_000),
      contributed: pesos(24_000),
      visibility: 'shared',
    });
    const worth = await new GetNetWorth({
      ...repos,
      history: new InMemoryNetWorthHistoryRepository(),
    }).execute();
    expect(
      worth.ok && [
        worth.value.assets.cents,
        worth.value.liabilities.cents,
        worth.value.netWorth.cents,
      ],
    ).toEqual([3_500_000, 400_000, 3_100_000]);
  });

  it('deducibles del año', async () => {
    const repos = buildRepos();
    const created = await repos.transactions.create(
      expense({ amount: pesos(800), merchant: 'Dentista' }),
    );
    if (!created.ok) throw new Error('mov');
    await repos.transactions.update(created.value.id, { deductibleKind: 'dental' });
    await repos.transactions.create(expense());
    const result = await new GetDeductibles(repos.transactions, clock).execute();
    expect(result.ok && result.value.total.cents).toBe(80_000);
  });
});

describe('consejero', () => {
  const seedHistory = async (repos: ReturnType<typeof buildRepos>) => {
    await repos.households.create('Casa');
    await repos.incomes.save({ name: 'Sueldo', amount: pesos(10_000), kind: 'fixed' });
    for (const month of ['2026-09', '2026-10', '2026-11']) {
      await repos.transactions.create(
        expense({
          amount: pesos(17_000),
          occurredAt: new Date(`${month}-10T12:00:00`),
          categoryId: 'home',
        }),
      );
    }
    // Esta quincena van a un ritmo que no alcanza.
    await repos.transactions.create(
      expense({
        amount: pesos(9_000),
        occurredAt: new Date('2026-12-03T12:00:00'),
        categoryId: 'shopping',
      }),
    );
  };

  it('aprende de sus movimientos: tasa de ahorro, ritmo y libertad financiera', async () => {
    const repos = buildRepos();
    await seedHistory(repos);
    const overview = await new GetAdvisorOverview(repos, new InMemoryTipRepository()).execute(
      'user-1',
    );
    if (!overview.ok) throw new Error('consejero');
    expect(overview.value.profile.savingsRatePercent).toBe(15);
    expect(overview.value.insights[0]?.title).toBe('A este ritmo no alcanza la quincena');
    expect(overview.value.profile.freedom?.years).toBeGreaterThan(
      overview.value.profile.freedom?.yearsWithMoreSavings ?? 0,
    );
  });

  it('el consejo del día se guarda una vez y «Lo voy a intentar» guarda el punto de partida', async () => {
    const repos = buildRepos();
    await seedHistory(repos);
    const tips = new InMemoryTipRepository();
    const first = await new GetTodayTip(repos, tips).execute('user-1');
    const again = await new GetTodayTip(repos, tips).execute('user-1');
    expect(first.ok && again.ok && first.value.id === again.value.id).toBe(true);
    expect(tips.items).toHaveLength(1);
    if (!first.ok) throw new Error('consejo');
    await new AnswerTip(repos, tips).execute(first.value, 'will-try', 'user-1');
    expect(tips.items[0]).toMatchObject({ feedback: 'will-try' });
    expect(tips.items[0]?.baseline).not.toBeNull();
  });
});

describe('tarea diaria', () => {
  it('genera el consejo de cada persona, lo manda por push y guarda el patrimonio del mes', async () => {
    const saved: Array<{ userId: string; tip: DailyTip }> = [];
    const pushes: string[] = [];
    const snapshots: string[] = [];
    const data: AdvisorData = {
      householdId: 'h1',
      memberIds: ['david', 'ana'],
      schedules: [],
      incomes: [],
      accounts: [
        {
          id: 'nomina',
          ownerId: 'david',
          kind: 'debit',
          name: 'Nómina',
          visibility: 'shared',
          currentBalance: pesos(5_000),
        },
      ],
      transactions: [],
      installments: [],
      settings: null,
      decisions: new Map(),
      budget: {},
      categoryConcepts: new Map(),
      investedTotal: pesos(1_000),
      loansNet: pesos(0),
      categoryNames: new Map(),
    };
    const report = await new RunDailyJob({
      clock,
      listHouseholdIds: async () => ok(['h1']),
      loadAdvisorData: async () => ok(data),
      tipHistory: async () => ok([]),
      saveTip: async (userId, _household, date, tip) => {
        saved.push({ userId, tip });
        return ok({ ...tip, id: `t-${userId}`, date, feedback: null, baseline: null });
      },
      pushTargets: async () =>
        ok([{ id: 'p1', userId: 'ana', endpoint: 'https://push', p256dh: 'k', auth: 'a' }]),
      sendPush: async (target, message) => {
        pushes.push(`${target.userId}: ${message.title}`);
        return 'sent';
      },
      removePushTarget: async () => undefined,
      markTipPushed: async () => undefined,
      saveNetWorthSnapshot: async (_household, month, assets) => {
        snapshots.push(`${month.toISO()} ${assets.cents}`);
        return ok(undefined);
      },
    }).execute();
    expect(report.ok && report.value).toEqual({ households: 1, tips: 2, pushesSent: 1 });
    expect(saved.map((entry) => entry.userId)).toEqual(['david', 'ana']);
    expect(pushes[0]).toMatch(/^ana: 💡 /);
    expect(snapshots).toEqual(['2026-12-01 600000']);
  });
});
