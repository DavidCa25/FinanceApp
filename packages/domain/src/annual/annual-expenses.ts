import { CalendarDate } from '../calendar/calendar-date';
import { Money } from '../money/money';

/** Gasto que llega una vez al año (seguro, predial, tenencia, membresías, regalos de fin de año). */
export interface AnnualExpense {
  readonly id: string;
  readonly name: string;
  readonly amount: Money;
  readonly month: number;
  readonly day: number;
}

export interface AnnualExpensePlan {
  readonly expense: AnnualExpense;
  readonly nextDue: CalendarDate;
  /** Días de pago que quedan antes de que llegue (incluye hoy si es día de pago). */
  readonly paydaysLeft: number;
  /** Lo que hay que apartar en cada día de pago para llegar sin sustos. */
  readonly perPayday: Money;
}

const dateInYear = (expense: AnnualExpense, year: number): CalendarDate =>
  CalendarDate.of(
    year,
    expense.month,
    Math.min(expense.day, CalendarDate.lastDayOfMonth(year, expense.month).day),
  );

export const nextOccurrence = (expense: AnnualExpense, today: CalendarDate): CalendarDate => {
  const thisYear = dateInYear(expense, today.year);
  return thisYear.isBefore(today) ? dateInYear(expense, today.year + 1) : thisYear;
};

/**
 * «Sin sustos»: cada gasto anual se divide entre los días de pago que faltan para que llegue.
 * `paydaysUntil` devuelve los días de pago desde hoy hasta la fecha dada.
 */
export const planAnnualExpenses = (
  expenses: readonly AnnualExpense[],
  today: CalendarDate,
  paydaysUntil: (end: CalendarDate) => readonly CalendarDate[],
): { plans: AnnualExpensePlan[]; perPaydayTotal: Money } => {
  const plans = expenses
    .map((expense) => {
      const nextDue = nextOccurrence(expense, today);
      const paydaysLeft = Math.max(1, paydaysUntil(nextDue).length);
      return { expense, nextDue, paydaysLeft, perPayday: expense.amount.multiply(1 / paydaysLeft) };
    })
    .sort((a, b) => a.nextDue.compareTo(b.nextDue));
  return {
    plans,
    perPaydayTotal: plans.reduce((sum, plan) => sum.add(plan.perPayday), Money.zero()),
  };
};
