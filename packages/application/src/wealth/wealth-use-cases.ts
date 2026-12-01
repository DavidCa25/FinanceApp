import {
  type AguinaldoPlan,
  type AnnualExpense,
  type AnnualExpensePlan,
  CalendarDate,
  type CategoryId,
  computeNetWorth,
  type Debt,
  err,
  installmentStatus,
  loanStatus,
  Money,
  type NetWorth,
  netLoans,
  ok,
  planAguinaldo,
  planAnnualExpenses,
  type Result,
} from '@nido/domain';
import type { Account, AccountRepository } from '../accounts/account';
import type { InstallmentRepository, Person, PersonRepository } from '../control/control';
import type { LoanRepository } from '../couple/couple';
import { schedulesFor } from '../planning/pay-period-service';
import type { PayScheduleRepository } from '../planning/planning';
import type { Clock } from '../shared/clock';
import { type DataError, validationError } from '../shared/errors';
import {
  type Category,
  type CategoryRepository,
  spendingSign,
  type Transaction,
  type TransactionRepository,
} from '../transactions/transaction';
import type {
  AnnualExpenseInput,
  AnnualExpenseRepository,
  Investment,
  InvestmentInput,
  InvestmentRepository,
  MoneyDate,
  MoneyDateRepository,
  NetWorthHistoryRepository,
  NetWorthSnapshot,
} from './wealth';

const HISTORY_LIMIT = 3000;
const MILLISECONDS_PER_DAY = 86_400_000;
const sum = (amounts: readonly Money[]): Money =>
  amounts.reduce((total, amount) => total.add(amount), Money.zero());

/** Fecha local (AAAA-MM-DD) de un movimiento. */
const dayOf = (date: Date): CalendarDate => {
  const pad = (value: number) => String(value).padStart(2, '0');
  return CalendarDate.parse(
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
  );
};

// ----------------------------------------------------------------- Gastos anuales

export interface AnnualOverview {
  readonly plans: readonly AnnualExpensePlan[];
  readonly perPaydayTotal: Money;
}

/** Los regalos de cumpleaños también se apartan poco a poco, como cualquier gasto anual. */
const GIFT_PREFIX = 'gift-';

/** Los regalos de cumpleaños aparecen como gasto anual, pero se editan desde Cumpleaños. */
export const isBirthdayGift = (expense: Pick<AnnualExpense, 'id'>): boolean =>
  expense.id.startsWith(GIFT_PREFIX);

const giftsAsAnnualExpenses = (people: readonly Person[]): AnnualExpense[] =>
  people.flatMap((person) =>
    person.giftBudget
      ? [
          {
            id: `${GIFT_PREFIX}${person.id}`,
            name: `Regalo de ${person.name}`,
            amount: person.giftBudget,
            month: person.birthMonth,
            day: person.birthDay,
          },
        ]
      : [],
  );

export class GetAnnualPlan {
  constructor(
    private readonly deps: {
      readonly annual: AnnualExpenseRepository;
      readonly schedules: PayScheduleRepository;
      readonly people: PersonRepository;
      readonly clock: Clock;
    },
  ) {}

  async execute(userId: string): Promise<Result<AnnualOverview, DataError>> {
    const [expenses, schedules, people] = await Promise.all([
      this.deps.annual.list(),
      this.deps.schedules.listHousehold(),
      this.deps.people.list(),
    ]);
    if (!expenses.ok) return expenses;
    if (!schedules.ok) return schedules;
    if (!people.ok) return people;
    const today = this.deps.clock.today();
    const mine = schedulesFor(schedules.value, userId);
    return ok(
      planAnnualExpenses(
        [...expenses.value, ...giftsAsAnnualExpenses(people.value)],
        today,
        (end) => mine.flatMap((schedule) => schedule.paydaysIn({ start: today, end })),
      ),
    );
  }
}

export class SaveAnnualExpense {
  constructor(private readonly annual: AnnualExpenseRepository) {}

  execute(input: AnnualExpenseInput, id?: string): Promise<Result<AnnualExpense, DataError>> {
    if (!input.name.trim()) return Promise.resolve(err(validationError('Ponle nombre al gasto.')));
    if (input.amount.cents <= 0) return Promise.resolve(err(validationError('Escribe el monto.')));
    return this.annual.save({ ...input, name: input.name.trim() }, id);
  }
}

export class RemoveAnnualExpense {
  constructor(private readonly annual: AnnualExpenseRepository) {}
  execute(id: string) {
    return this.annual.remove(id);
  }
}

// ----------------------------------------------------------------- Patrimonio

/** Cuentas con saldo que cuentan como «lo que tienen» (dinero disponible). */
const isLiquid = (account: Account) =>
  account.kind === 'debit' || account.kind === 'cash' || account.kind === 'other';

/**
 * Deuda actual estimada de una tarjeta: compras y retiros con ella, menos devoluciones y los pagos
 * que le llegaron (transferencias hacia la tarjeta).
 */
const creditDebtOf = (
  account: Account,
  transactions: readonly Transaction[],
  since: Date,
): Money => {
  const recent = transactions.filter((transaction) => transaction.occurredAt >= since);
  const charged = recent.filter((transaction) => transaction.accountId === account.id);
  const paid = recent.filter(
    (transaction) =>
      transaction.kind === 'transfer' && transaction.transferAccountId === account.id,
  );
  return sum(
    charged.map((transaction) =>
      transaction.kind === 'refund'
        ? Money.zero().subtract(transaction.amount)
        : transaction.amount,
    ),
  ).subtract(sum(paid.map((transaction) => transaction.amount)));
};

const CREDIT_LOOKBACK_DAYS = 60;

export interface NetWorthOverview extends NetWorth {
  readonly liquid: Money;
  readonly invested: Money;
  readonly creditDebt: Money;
  readonly investments: readonly Investment[];
  readonly history: readonly NetWorthSnapshot[];
}

export class GetNetWorth {
  constructor(
    private readonly deps: {
      readonly accounts: AccountRepository;
      readonly investments: InvestmentRepository;
      readonly loans: LoanRepository;
      readonly installments: InstallmentRepository;
      readonly transactions: TransactionRepository;
      readonly history: NetWorthHistoryRepository;
      readonly clock: Clock;
    },
  ) {}

  async execute(): Promise<Result<NetWorthOverview, DataError>> {
    const now = this.deps.clock.now();
    const since = new Date(now.getTime() - CREDIT_LOOKBACK_DAYS * MILLISECONDS_PER_DAY);
    const [accounts, investments, loans, installments, transactions, history] = await Promise.all([
      this.deps.accounts.list(),
      this.deps.investments.list(),
      this.deps.loans.list(),
      this.deps.installments.list(),
      this.deps.transactions.list({ status: 'confirmed', from: since, limit: HISTORY_LIMIT }),
      this.deps.history.list(),
    ]);
    if (!accounts.ok) return accounts;
    if (!investments.ok) return investments;
    if (!loans.ok) return loans;
    if (!installments.ok) return installments;
    if (!transactions.ok) return transactions;
    if (!history.ok) return history;
    const today = this.deps.clock.today();

    const cash = accounts.value
      .filter(isLiquid)
      .map((account) => account.currentBalance ?? Money.zero());
    const credit = accounts.value
      .filter((account) => account.kind === 'credit')
      .map((account) => creditDebtOf(account, transactions.value, since));
    const invested = investments.value.map((investment) => investment.currentValue);
    const installmentsRemaining = sum(
      installments.value.map((plan) => installmentStatus(plan, today).remaining),
    );
    const worth = computeNetWorth({
      cash,
      investments: invested,
      loansNet: netLoans(loans.value.map((loan) => loanStatus(loan, today))),
      creditDebt: credit,
      installmentsRemaining,
    });
    return ok({
      ...worth,
      liquid: sum(cash),
      invested: sum(invested),
      creditDebt: sum(credit),
      investments: investments.value,
      history: history.value,
    });
  }
}

export class SaveInvestment {
  constructor(private readonly investments: InvestmentRepository) {}

  execute(input: InvestmentInput, id?: string): Promise<Result<Investment, DataError>> {
    if (!input.name.trim())
      return Promise.resolve(err(validationError('Ponle nombre a la inversión.')));
    if (input.currentValue.isNegative())
      return Promise.resolve(err(validationError('El valor no puede ser negativo.')));
    return this.investments.save({ ...input, name: input.name.trim() }, id);
  }
}

export class RemoveInvestment {
  constructor(private readonly investments: InvestmentRepository) {}
  execute(id: string) {
    return this.investments.remove(id);
  }
}

// ----------------------------------------------------------------- Aguinaldo

/** Meses de gastos básicos que debe cubrir el fondo de emergencia. */
const EMERGENCY_TARGET_MONTHS = 3;
const ESSENTIAL_CATEGORIES: readonly CategoryId[] = [
  'home',
  'utilities',
  'groceries',
  'health',
  'transport',
];
const ESSENTIALS_LOOKBACK_DAYS = 90;
const LOOKBACK_MONTHS = 3;
const JANUARY = 1;

export class GetAguinaldoPlans {
  constructor(
    private readonly deps: {
      readonly accounts: AccountRepository;
      readonly annual: AnnualExpenseRepository;
      readonly transactions: TransactionRepository;
      readonly clock: Clock;
    },
  ) {}

  async execute(amount: Money): Promise<Result<AguinaldoPlan[], DataError>> {
    if (amount.cents <= 0) return err(validationError('Escribe cuánto les llega de aguinaldo.'));
    const now = this.deps.clock.now();
    const since = new Date(now.getTime() - ESSENTIALS_LOOKBACK_DAYS * MILLISECONDS_PER_DAY);
    const [accounts, annual, transactions] = await Promise.all([
      this.deps.accounts.list(),
      this.deps.annual.list(),
      this.deps.transactions.list({ status: 'confirmed', from: since, limit: HISTORY_LIMIT }),
    ]);
    if (!accounts.ok) return accounts;
    if (!annual.ok) return annual;
    if (!transactions.ok) return transactions;

    const debts: Debt[] = accounts.value
      .filter((account) => account.kind === 'credit')
      .map((account) => ({
        id: account.id,
        name: account.name,
        balance: creditDebtOf(
          account,
          transactions.value,
          new Date(now.getTime() - CREDIT_LOOKBACK_DAYS * MILLISECONDS_PER_DAY),
        ),
        annualRatePercent: account.annualRatePercent ?? 0,
      }))
      .filter((debt) => debt.balance.cents > 0);
    const monthlyEssentials = sum(
      transactions.value
        .filter(
          (transaction) =>
            transaction.kind === 'expense' &&
            transaction.categoryId &&
            ESSENTIAL_CATEGORIES.includes(transaction.categoryId),
        )
        .map((transaction) => transaction.amount),
    ).multiply(1 / LOOKBACK_MONTHS);
    const liquid = sum(
      accounts.value.filter(isLiquid).map((account) => account.currentBalance ?? Money.zero()),
    );
    const gap = monthlyEssentials.multiply(EMERGENCY_TARGET_MONTHS).subtract(liquid);

    return ok(
      planAguinaldo({
        amount,
        debts,
        januaryCosts: sum(
          annual.value
            .filter((expense) => expense.month === JANUARY)
            .map((expense) => expense.amount),
        ),
        emergencyGap: gap.isNegative() ? Money.zero() : gap,
      }),
    );
  }
}

// ----------------------------------------------------------------- Reportes y deducibles

export interface MonthReport {
  readonly month: string;
  readonly income: Money;
  readonly expenses: Money;
  readonly byCategory: ReadonlyArray<{
    readonly category: Category | null;
    readonly amount: Money;
  }>;
}

const REPORT_MONTHS = 6;
const monthKey = (date: Date): string => dayOf(date).toISO().slice(0, 7);

/** Últimos 6 meses: ingresos registrados, gasto neto y gasto por categoría. */
export class GetReports {
  constructor(
    private readonly deps: {
      readonly transactions: TransactionRepository;
      readonly categories: CategoryRepository;
      readonly clock: Clock;
    },
  ) {}

  async execute(): Promise<Result<MonthReport[], DataError>> {
    const today = this.deps.clock.today();
    const start = today.addMonths(1 - REPORT_MONTHS);
    const [transactions, categories] = await Promise.all([
      this.deps.transactions.list({
        status: 'confirmed',
        from: new Date(`${start.toISO()}T00:00:00`),
        limit: HISTORY_LIMIT,
      }),
      this.deps.categories.list(),
    ]);
    if (!transactions.ok) return transactions;
    if (!categories.ok) return categories;

    const months = Array.from({ length: REPORT_MONTHS }, (_, index) =>
      start.addMonths(index).toISO().slice(0, 7),
    );
    return ok(
      months.map((month) => {
        const inMonth = transactions.value.filter(
          (transaction) => monthKey(transaction.occurredAt) === month,
        );
        const signed = (transaction: Transaction) =>
          transaction.kind === 'refund'
            ? Money.zero().subtract(transaction.amount)
            : transaction.amount;
        const spending = inMonth.filter((transaction) => spendingSign(transaction.kind) !== 0);
        const byCategory = new Map<string, Money>();
        for (const transaction of spending) {
          const key = transaction.categoryId ?? '';
          byCategory.set(key, (byCategory.get(key) ?? Money.zero()).add(signed(transaction)));
        }
        return {
          month,
          income: sum(
            inMonth
              .filter((transaction) => transaction.kind === 'income')
              .map((transaction) => transaction.amount),
          ),
          expenses: sum(spending.map(signed)),
          byCategory: [...byCategory]
            .map(([categoryId, amount]) => ({
              category: categories.value.find((category) => category.id === categoryId) ?? null,
              amount,
            }))
            .filter((line) => line.amount.cents > 0)
            .sort((a, b) => b.amount.cents - a.amount.cents),
        };
      }),
    );
  }
}

export interface DeductiblesOverview {
  readonly year: number;
  readonly total: Money;
  readonly items: readonly Transaction[];
}

/** Gastos marcados como deducibles en el año, para la declaración anual. */
export class GetDeductibles {
  constructor(
    private readonly transactions: TransactionRepository,
    private readonly clock: Clock,
  ) {}

  async execute(
    year: number = this.clock.today().year,
  ): Promise<Result<DeductiblesOverview, DataError>> {
    const list = await this.transactions.list({
      status: 'confirmed',
      from: new Date(`${year}-01-01T00:00:00`),
      to: new Date(`${year}-12-31T23:59:59.999`),
      limit: HISTORY_LIMIT,
    });
    if (!list.ok) return list;
    const items = list.value.filter((transaction) => transaction.deductibleKind);
    return ok({ year, total: sum(items.map((transaction) => transaction.amount)), items });
  }
}

// ----------------------------------------------------------------- Cita de dinero

export class ListMoneyDates {
  constructor(private readonly dates: MoneyDateRepository) {}
  execute(): Promise<Result<MoneyDate[], DataError>> {
    return this.dates.list();
  }
}

export class SaveMoneyDate {
  constructor(
    private readonly dates: MoneyDateRepository,
    private readonly clock: Clock,
  ) {}

  /** Guarda los acuerdos de hoy, o corrige los de una cita anterior si recibe `id`. */
  execute(agreements: string, id?: string): Promise<Result<MoneyDate, DataError>> {
    if (!agreements.trim())
      return Promise.resolve(err(validationError('Escriban al menos un acuerdo.')));
    return id
      ? this.dates.update(id, agreements.trim())
      : this.dates.create(agreements.trim(), this.clock.today());
  }
}
