import {
  CalendarDate,
  creditUsagePercent,
  currentStatementCycle,
  type DateRange,
  HIGH_CREDIT_USAGE_PERCENT,
  isWithin,
  Money,
  ok,
  type Result,
} from '@nido/domain';
import type { Clock } from '../shared/clock';
import type { DataError } from '../shared/errors';
import type { Transaction, TransactionRepository } from '../transactions/transaction';
import type { Account, AccountRepository } from './account';

export interface AccountOverview {
  readonly account: Account;
  /** Gastado en el ciclo de corte actual (confirmado y pendiente). */
  readonly spentThisCycle: Money;
  readonly cycle: DateRange | null;
  readonly usagePercent: number | null;
  readonly highUsage: boolean;
}

/** Ventana suficiente para cubrir cualquier ciclo de corte mensual. */
const LOOKBACK_DAYS = 35;

const spentIn = (
  transactions: readonly Transaction[],
  accountId: string,
  range: DateRange | null,
): Money =>
  transactions
    .filter(
      (transaction) =>
        transaction.accountId === accountId &&
        transaction.kind === 'expense' &&
        transaction.status !== 'discarded' &&
        (!range || isWithin(CalendarDate.parse(localIsoDate(transaction.occurredAt)), range)),
    )
    .reduce((total, transaction) => total.add(transaction.amount), Money.zero());

const localIsoDate = (date: Date): string => {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/** Tarjetas con lo gastado en su ciclo y el % del límite (regla: alerta desde 70%). */
export class GetAccountsOverview {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly transactions: TransactionRepository,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<Result<AccountOverview[], DataError>> {
    const today = this.clock.today();
    const [accounts, transactions] = await Promise.all([
      this.accounts.list(),
      this.transactions.list({
        from: new Date(`${today.addDays(-LOOKBACK_DAYS).toISO()}T00:00:00`),
      }),
    ]);
    if (!accounts.ok) return accounts;
    if (!transactions.ok) return transactions;

    return ok(
      accounts.value.map((account) => {
        const cycle = account.statementDay
          ? currentStatementCycle(account.statementDay, today)
          : null;
        const spentThisCycle = spentIn(transactions.value, account.id, cycle);
        const usagePercent = account.creditLimit
          ? creditUsagePercent(spentThisCycle, account.creditLimit)
          : null;
        return {
          account,
          spentThisCycle,
          cycle,
          usagePercent,
          highUsage: usagePercent !== null && usagePercent >= HIGH_CREDIT_USAGE_PERCENT,
        };
      }),
    );
  }
}
