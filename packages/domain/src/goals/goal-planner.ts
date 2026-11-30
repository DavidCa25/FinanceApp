import type { CalendarDate } from '../calendar/calendar-date';
import { Money } from '../money/money';
import { type DomainError, domainError } from '../shared/domain-error';
import { err, ok, type Result } from '../shared/result';

/** Pago parcial con fecha dentro de una meta (ej. anticipo del hotel). Es parte del total. */
export interface GoalMilestone {
  readonly label: string;
  readonly amount: Money;
  readonly dueDate: CalendarDate;
}

export interface GoalPlanInput {
  readonly target: Money;
  readonly saved: Money;
  /** Días de pago desde hoy hasta la fecha de la meta (de `PaySchedule.paydaysIn`). */
  readonly paydays: readonly CalendarDate[];
  readonly milestones?: readonly GoalMilestone[];
}

export type GoalPlanEntry =
  | {
      readonly kind: 'contribution';
      readonly date: CalendarDate;
      readonly amount: Money;
      readonly balance: Money;
    }
  | {
      readonly kind: 'milestone';
      readonly date: CalendarDate;
      readonly label: string;
      readonly amount: Money;
      readonly balance: Money;
    };

export interface GoalPlan {
  /** Cuánto apartar en cada día de pago. */
  readonly perPeriod: Money;
  readonly periods: number;
  readonly entries: readonly GoalPlanEntry[];
  readonly alreadyReached: boolean;
}

export type GoalPlanError = DomainError<'GOAL_NO_PERIODS_LEFT'>;

const ceilDiv = (numerator: number, denominator: number): number =>
  Math.ceil(numerator / denominator);

const sortByDate = <T extends { readonly dueDate: CalendarDate }>(items: readonly T[]): T[] =>
  [...items].sort((a, b) => a.dueDate.compareTo(b.dueDate));

/**
 * Tabulador de una meta: cuánto apartar cada día de pago para llegar a tiempo, cubriendo
 * además cada anticipo en su fecha. Se toma el mayor entre «total entre periodos» y lo que exige
 * cada anticipo con los periodos que hay antes de él.
 */
export const planGoal = (input: GoalPlanInput): Result<GoalPlan, GoalPlanError> => {
  const remaining = input.target.subtract(input.saved);
  if (remaining.cents <= 0) {
    return ok({ perPeriod: Money.zero(), periods: 0, entries: [], alreadyReached: true });
  }
  if (input.paydays.length === 0) {
    return err(
      domainError('GOAL_NO_PERIODS_LEFT', 'No quedan días de pago antes de la fecha de la meta.'),
    );
  }

  const milestones = sortByDate(input.milestones ?? []);
  let perPeriodCents = ceilDiv(remaining.cents, input.paydays.length);
  let cumulativeMilestones = 0;
  for (const milestone of milestones) {
    cumulativeMilestones += milestone.amount.cents;
    const periodsBefore = input.paydays.filter((date) => !date.isAfter(milestone.dueDate)).length;
    const neededByThen = cumulativeMilestones - input.saved.cents;
    if (periodsBefore > 0 && neededByThen > 0) {
      perPeriodCents = Math.max(perPeriodCents, ceilDiv(neededByThen, periodsBefore));
    }
  }

  const perPeriod = Money.fromCents(perPeriodCents);
  if (!perPeriod.ok) return err(domainError('GOAL_NO_PERIODS_LEFT', perPeriod.error.message));

  const entries: GoalPlanEntry[] = [];
  let balance = input.saved;
  const pending = [...milestones];
  for (const payday of input.paydays) {
    while (pending[0]?.dueDate.isBefore(payday)) {
      const milestone = pending.shift();
      if (milestone) {
        balance = balance.subtract(milestone.amount);
        entries.push({
          kind: 'milestone',
          date: milestone.dueDate,
          label: milestone.label,
          amount: milestone.amount,
          balance,
        });
      }
    }
    balance = balance.add(perPeriod.value);
    entries.push({ kind: 'contribution', date: payday, amount: perPeriod.value, balance });
  }
  for (const milestone of pending) {
    balance = balance.subtract(milestone.amount);
    entries.push({
      kind: 'milestone',
      date: milestone.dueDate,
      label: milestone.label,
      amount: milestone.amount,
      balance,
    });
  }

  return ok({
    perPeriod: perPeriod.value,
    periods: input.paydays.length,
    entries,
    alreadyReached: false,
  });
};
