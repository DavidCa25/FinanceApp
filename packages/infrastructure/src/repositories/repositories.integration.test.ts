import { CalendarDate, Money } from '@nido/domain';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SupabaseAccountRepository } from './supabase-account-repository';
import { SupabaseContext } from './supabase-context';
import { SupabaseHouseholdRepository } from './supabase-household-repository';
import {
  SupabaseBudgetRepository,
  SupabaseGoalRepository,
  SupabaseIncomeRepository,
  SupabasePayScheduleRepository,
} from './supabase-planning-repositories';
import {
  SupabaseCategoryRepository,
  SupabaseTransactionRepository,
} from './supabase-transaction-repository';

/** Integración real contra Supabase local. Se omite si no hay variables SUPABASE_TEST_*. */
const url = process.env.SUPABASE_TEST_URL ?? '';
const publishableKey = process.env.SUPABASE_TEST_PUBLISHABLE_KEY ?? '';
const secretKey = process.env.SUPABASE_TEST_SECRET_KEY ?? '';

const pesos = (amount: number) => {
  const result = Money.fromPesos(amount);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

const unwrap = <T>(
  result: { ok: true; value: T } | { ok: false; error: { message: string } },
): T => {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

describe.skipIf(!url)('repositorios de Supabase (dos personas)', () => {
  let admin: SupabaseClient;
  const createdUsers: string[] = [];

  const signIn = async (name: string): Promise<SupabaseContext> => {
    const email = `${name}-${Date.now()}@test.mx`;
    const password = 'clave-de-prueba-1';
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: name },
    });
    if (created.error) throw created.error;
    createdUsers.push(created.data.user.id);
    const client: SupabaseClient = createClient(url, publishableKey, {
      auth: { persistSession: false },
    });
    const session = await client.auth.signInWithPassword({ email, password });
    if (session.error) throw session.error;
    return new SupabaseContext(client);
  };

  let david: SupabaseContext;
  let pareja: SupabaseContext;

  beforeAll(async () => {
    admin = createClient(url, secretKey, { auth: { persistSession: false } });
    david = await signIn('David');
    pareja = await signIn('Pareja');
  });

  afterAll(async () => {
    for (const id of createdUsers) await admin.auth.admin.deleteUser(id);
  });

  it('hogar: crear, invitar y unir a la pareja; ambos ven a los dos', async () => {
    const davidHouseholds = new SupabaseHouseholdRepository(david);
    expect(unwrap(await davidHouseholds.findMine())).toBeNull();
    unwrap(await davidHouseholds.create('Casa'));
    const invite = unwrap(await davidHouseholds.createInvite());

    const parejaHouseholds = new SupabaseHouseholdRepository(pareja);
    const reused = await parejaHouseholds.join('ZZZZZZ');
    expect(!reused.ok && reused.error.code).toBe('INVALID_INVITE');
    unwrap(await parejaHouseholds.join(invite.code));

    const seenByPareja = unwrap(await parejaHouseholds.findMine());
    expect(seenByPareja?.members.map((member) => member.displayName).sort()).toEqual([
      'David',
      'Pareja',
    ]);
  });

  it('cuentas y movimientos: lo privado no se comparte', async () => {
    const account = unwrap(
      await new SupabaseAccountRepository(david).create({
        kind: 'credit',
        name: 'BBVA Azul',
        walletName: 'BBVA Azul',
        creditLimit: pesos(45_000),
        statementDay: 20,
        paymentDueDay: 10,
        visibility: 'shared',
      }),
    );
    expect(account.creditLimit?.toPesos()).toBe(45_000);

    const davidTransactions = new SupabaseTransactionRepository(david);
    const base = {
      kind: 'expense' as const,
      occurredAt: new Date(),
      categoryId: 'groceries' as const,
      accountId: account.id,
      note: null,
      split: 'equal' as const,
      source: 'manual' as const,
    };
    const shared = unwrap(
      await davidTransactions.create({
        ...base,
        amount: pesos(1184),
        merchant: 'Superama',
        status: 'pending',
        visibility: 'shared',
      }),
    );
    unwrap(
      await davidTransactions.create({
        ...base,
        amount: pesos(500),
        merchant: 'Regalo sorpresa',
        status: 'confirmed',
        visibility: 'private',
      }),
    );

    const parejaTransactions = new SupabaseTransactionRepository(pareja);
    const inbox = unwrap(await parejaTransactions.list({ status: 'pending' }));
    expect(inbox.map((t) => t.merchant)).toEqual(['Superama']);
    unwrap(await parejaTransactions.setStatus([shared.id], 'confirmed'));
    const all = unwrap(await parejaTransactions.list({}));
    expect(all.map((t) => t.merchant)).toEqual(['Superama']);
    expect(unwrap(await davidTransactions.list({ search: 'regalo' }))).toHaveLength(1);
  });

  it('categorías del catálogo', async () => {
    const categories = unwrap(await new SupabaseCategoryRepository(david).list());
    expect(categories.find((category) => category.id === 'small-spend')?.isSmallSpend).toBe(true);
  });

  it('calendario de pago: reemplazar conserva historial y no rompe con cambios el mismo día', async () => {
    const schedules = new SupabasePayScheduleRepository(david);
    const record = (from: string, days: number[]) => ({
      frequency: 'semi_monthly' as const,
      days,
      anchorDate: null,
      nonWorkingDayPolicy: 'previous-business-day' as const,
      effectiveFrom: from,
      effectiveTo: null,
    });
    unwrap(
      await schedules.replaceMine(record('2026-01-01', [15, 31]), CalendarDate.parse('2025-12-31')),
    );
    unwrap(
      await schedules.replaceMine(record('2027-01-05', [10, 25]), CalendarDate.parse('2027-01-04')),
    );
    unwrap(
      await schedules.replaceMine(record('2027-01-05', [1, 16]), CalendarDate.parse('2027-01-04')),
    );
    const mine = unwrap(await schedules.listHousehold());
    expect(mine.map((s) => [s.record.effectiveFrom, s.record.effectiveTo, s.record.days])).toEqual([
      ['2026-01-01', '2027-01-04', [15, 31]],
      ['2027-01-05', null, [1, 16]],
    ]);
  });

  it('ingresos y presupuesto del hogar', async () => {
    unwrap(
      await new SupabaseIncomeRepository(david).save({
        name: 'Sueldo',
        amount: pesos(8700),
        kind: 'fixed',
      }),
    );
    unwrap(
      await new SupabaseIncomeRepository(pareja).save({
        name: 'Sueldo',
        amount: pesos(5800),
        kind: 'fixed',
      }),
    );
    const incomes = unwrap(await new SupabaseIncomeRepository(pareja).listHousehold());
    expect(incomes.reduce((sum, income) => sum + income.amount.toPesos(), 0)).toBe(14_500);

    unwrap(
      await new SupabaseBudgetRepository(david).saveAllocations({
        fixed: pesos(5000),
        fun: pesos(1500),
      }),
    );
    unwrap(await new SupabaseBudgetRepository(pareja).saveAllocations({ fun: pesos(1200) }));
    const budget = unwrap(await new SupabaseBudgetRepository(david).getAllocations());
    expect(budget.fixed?.toPesos()).toBe(5000);
    expect(budget.fun?.toPesos()).toBe(1200);
  });

  it('metas con anticipo y aportes', async () => {
    const goals = new SupabaseGoalRepository(david);
    const goal = unwrap(
      await goals.create({
        name: 'Playa en familia',
        target: pesos(32_000),
        saved: pesos(6_000),
        dueDate: CalendarDate.parse('2027-08-14'),
        scope: 'shared',
        project: 'Pareja',
        milestones: [
          {
            label: 'Anticipo hotel',
            amount: pesos(8_000),
            dueDate: CalendarDate.parse('2027-03-15'),
          },
        ],
      }),
    );
    unwrap(
      await new SupabaseGoalRepository(pareja).addContribution(
        goal.id,
        pesos(1_625),
        CalendarDate.parse('2026-12-15'),
      ),
    );
    const reloaded = unwrap(await goals.findById(goal.id));
    expect(reloaded.saved.toPesos()).toBe(7_625);
    expect(reloaded.milestones[0]?.label).toBe('Anticipo hotel');
  });
});
