import type { CalendarDate } from '../calendar/calendar-date';
import { Money } from '../money/money';

/** Un abono a un préstamo (se puede deshacer si se capturó mal). */
export interface LoanPayment {
  readonly id: string;
  readonly amount: Money;
  readonly paidOn: CalendarDate;
}

/** Préstamo con alguien de fuera del hogar: les deben (`lent`) o deben (`borrowed`). */
export interface Loan {
  readonly id: string;
  readonly counterparty: string;
  readonly direction: 'lent' | 'borrowed';
  readonly principal: Money;
  readonly payments: readonly LoanPayment[];
  readonly dueDate: CalendarDate | null;
}

export interface LoanStatus {
  readonly loan: Loan;
  readonly paid: Money;
  readonly outstanding: Money;
  readonly isSettled: boolean;
  readonly isOverdue: boolean;
}

export const loanStatus = (loan: Loan, today: CalendarDate): LoanStatus => {
  const paid = loan.payments.reduce((sum, payment) => sum.add(payment.amount), Money.zero());
  const remaining = loan.principal.subtract(paid);
  const outstanding = remaining.isNegative() ? Money.zero() : remaining;
  const isSettled = outstanding.isZero();
  return {
    loan,
    paid,
    outstanding,
    isSettled,
    isOverdue: !isSettled && loan.dueDate !== null && loan.dueDate.isBefore(today),
  };
};

/** Neto de préstamos: positivo si les deben más de lo que deben. */
export const netLoans = (statuses: readonly LoanStatus[]): Money =>
  statuses.reduce(
    (sum, status) =>
      status.loan.direction === 'lent'
        ? sum.add(status.outstanding)
        : sum.subtract(status.outstanding),
    Money.zero(),
  );
