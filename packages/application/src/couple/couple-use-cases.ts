import {
  type CoupleBalance,
  coupleBalance,
  err,
  type LoanStatus,
  loanStatus,
  Money,
  netLoans,
  ok,
  type Result,
} from '@nido/domain';
import type { HouseholdRepository } from '../household/household';
import type { IncomeRepository } from '../planning/planning';
import type { Clock } from '../shared/clock';
import { type DataError, validationError } from '../shared/errors';
import type { TransactionRepository } from '../transactions/transaction';
import type {
  LoanInput,
  LoanRecord,
  LoanRepository,
  SettlementRecord,
  SettlementRepository,
} from './couple';

const HISTORY_LIMIT = 2000;

export interface CoupleOverview {
  readonly balance: CoupleBalance;
  /** Nombre de cada quien, para decir «Ana le debe a David». */
  readonly names: ReadonlyMap<string, string>;
  readonly settlements: readonly SettlementRecord[];
  readonly hasPartner: boolean;
}

/** Saldo entre ustedes: lo compartido que pagó cada quien, menos lo que ya se pagaron. */
export class GetCoupleBalance {
  constructor(
    private readonly deps: {
      readonly households: HouseholdRepository;
      readonly transactions: TransactionRepository;
      readonly settlements: SettlementRepository;
      readonly incomes: IncomeRepository;
    },
  ) {}

  async execute(): Promise<Result<CoupleOverview, DataError>> {
    const [household, transactions, settlements, incomes] = await Promise.all([
      this.deps.households.findMine(),
      this.deps.transactions.list({ status: 'confirmed', limit: HISTORY_LIMIT }),
      this.deps.settlements.list(),
      this.deps.incomes.listHousehold(),
    ]);
    if (!household.ok) return household;
    if (!transactions.ok) return transactions;
    if (!settlements.ok) return settlements;
    if (!incomes.ok) return incomes;
    const members = household.value?.members ?? [];
    const names = new Map(members.map((member) => [member.userId, member.displayName]));
    const [first, second] = members;
    if (!first || !second) {
      return ok({
        balance: coupleBalance(['', ''], [], [], () => Money.zero()),
        names,
        settlements: settlements.value,
        hasPartner: false,
      });
    }
    const incomeOf = (userId: string) =>
      incomes.value
        .filter((income) => income.userId === userId && income.kind === 'fixed')
        .reduce((sum, income) => sum.add(income.amount), Money.zero());
    const balance = coupleBalance(
      [first.userId, second.userId],
      transactions.value
        .filter(
          (transaction) => transaction.kind === 'expense' && transaction.visibility === 'shared',
        )
        .map((transaction) => ({
          amount: transaction.amount,
          paidBy: transaction.paidBy,
          split: transaction.split,
        })),
      settlements.value.map((settlement) => ({
        from: settlement.fromUser,
        to: settlement.toUser,
        amount: settlement.amount,
      })),
      incomeOf,
    );
    return ok({ balance, names, settlements: settlements.value, hasPartner: true });
  }
}

/** «Quedar a mano»: quien debe le paga a la pareja y se registra. */
export class RecordSettlement {
  constructor(
    private readonly settlements: SettlementRepository,
    private readonly clock: Clock,
  ) {}

  execute(input: {
    fromUser: string;
    toUser: string;
    amount: Money;
  }): Promise<Result<SettlementRecord, DataError>> {
    if (input.amount.cents <= 0)
      return Promise.resolve(err(validationError('Escribe un monto mayor a cero.')));
    return this.settlements.create({ ...input, paidOn: this.clock.today() });
  }
}

/** Estado del préstamo junto con lo capturado (para poder corregirlo). */
export interface LoanEntry extends LoanStatus {
  readonly record: LoanRecord;
}

export interface LoansOverview {
  readonly loans: readonly LoanEntry[];
  /** Positivo: les deben más de lo que deben. */
  readonly net: Money;
}

export class GetLoans {
  constructor(
    private readonly loans: LoanRepository,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<Result<LoansOverview, DataError>> {
    const loans = await this.loans.list();
    if (!loans.ok) return loans;
    const today = this.clock.today();
    const statuses = loans.value
      .map((loan) => ({ ...loanStatus(loan, today), record: loan }))
      .sort((a, b) => Number(a.isSettled) - Number(b.isSettled));
    return ok({ loans: statuses, net: netLoans(statuses) });
  }
}

/** Registra un préstamo nuevo o corrige uno existente (con `id`). */
export class SaveLoan {
  constructor(private readonly loans: LoanRepository) {}

  execute(input: LoanInput, id?: string): Promise<Result<LoanRecord, DataError>> {
    if (!input.counterparty.trim())
      return Promise.resolve(err(validationError('¿A quién le prestaron o quién les prestó?')));
    if (input.principal.cents <= 0)
      return Promise.resolve(err(validationError('Escribe el monto del préstamo.')));
    const clean = { ...input, counterparty: input.counterparty.trim() };
    return id ? this.loans.update(id, clean) : this.loans.create(clean);
  }
}

export class AddLoanPayment {
  constructor(private readonly loans: LoanRepository) {}

  execute(loanId: string, amount: Money): Promise<Result<void, DataError>> {
    if (amount.cents <= 0) return Promise.resolve(err(validationError('Escribe el abono.')));
    return this.loans.addPayment(loanId, amount);
  }
}

/** Deshace un abono capturado por error. */
export class RemoveLoanPayment {
  constructor(private readonly loans: LoanRepository) {}
  execute(paymentId: string) {
    return this.loans.removePayment(paymentId);
  }
}

/** Borra un pago entre ustedes registrado por error. */
export class RemoveSettlement {
  constructor(private readonly settlements: SettlementRepository) {}
  execute(id: string) {
    return this.settlements.remove(id);
  }
}

export class RemoveLoan {
  constructor(private readonly loans: LoanRepository) {}
  execute(id: string) {
    return this.loans.remove(id);
  }
}
