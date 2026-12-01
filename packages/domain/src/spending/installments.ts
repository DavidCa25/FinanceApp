import type { CalendarDate } from '../calendar/calendar-date';
import { Money } from '../money/money';

/** Compra a meses sin intereses (MSI). */
export interface InstallmentPlan {
  readonly id: string;
  readonly description: string;
  readonly total: Money;
  readonly months: number;
  /** Mes del primer pago. */
  readonly firstPayment: CalendarDate;
}

export interface InstallmentStatus {
  readonly plan: InstallmentPlan;
  readonly monthlyPayment: Money;
  readonly paidMonths: number;
  readonly remainingMonths: number;
  readonly remaining: Money;
  readonly isFinished: boolean;
}

const MONTHS_PER_YEAR = 12;

const monthsBetween = (from: CalendarDate, to: CalendarDate): number =>
  (to.year - from.year) * MONTHS_PER_YEAR + (to.month - from.month);

/** Pago mensual, redondeado al centavo. */
const monthlyPaymentOf = (plan: InstallmentPlan): Money =>
  plan.months > 0 ? plan.total.multiply(1 / plan.months) : plan.total;

/** Cómo va un plan de MSI a la fecha de hoy. */
export const installmentStatus = (
  plan: InstallmentPlan,
  today: CalendarDate,
): InstallmentStatus => {
  const elapsed = monthsBetween(plan.firstPayment, today) + 1;
  const paidMonths = Math.min(Math.max(elapsed, 0), plan.months);
  const remainingMonths = plan.months - paidMonths;
  const monthlyPayment = monthlyPaymentOf(plan);
  const remaining = remainingMonths === 0 ? Money.zero() : monthlyPayment.multiply(remainingMonths);
  return {
    plan,
    monthlyPayment,
    paidMonths,
    remainingMonths,
    remaining,
    isFinished: remainingMonths === 0,
  };
};

/** Cuánto se compromete cada mes en MSI activos. */
export const monthlyInstallmentCommitment = (
  plans: readonly InstallmentPlan[],
  today: CalendarDate,
): Money =>
  plans
    .map((plan) => installmentStatus(plan, today))
    .filter((status) => !status.isFinished)
    .reduce((sum, status) => sum.add(status.monthlyPayment), Money.zero());

/** Simulador «¿y si compro X a N meses?»: el compromiso mensual quedaría así. */
export const simulateInstallment = (
  plans: readonly InstallmentPlan[],
  purchase: Money,
  months: number,
  today: CalendarDate,
): Money =>
  monthlyInstallmentCommitment(plans, today).add(
    months > 0 ? purchase.multiply(1 / months) : purchase,
  );
