import { CalendarDate, formatPesos, ok, type Result } from '@nido/domain';
import type { Account } from '../accounts/account';
import type { Person } from '../control/control';
import { schedulesFor } from '../planning/pay-period-service';
import type { Goal, MemberPaySchedule } from '../planning/planning';
import type { Clock } from '../shared/clock';
import type { DataError } from '../shared/errors';

/** Evento de día completo del calendario de iCloud. */
export interface CalendarEvent {
  readonly uid: string;
  readonly title: string;
  readonly date: CalendarDate;
  readonly description?: string;
  readonly yearly?: boolean;
}

export interface CalendarOwner {
  readonly userId: string;
  readonly householdId: string;
}

export interface CalendarData {
  readonly schedules: readonly MemberPaySchedule[];
  readonly accounts: readonly Account[];
  readonly goals: readonly Goal[];
  readonly people: readonly Person[];
}

export interface CalendarFeedPorts {
  readonly clock: Clock;
  readonly hashToken: (token: string) => Promise<string>;
  readonly findCalendarOwner: (
    tokenHash: string,
  ) => Promise<Result<CalendarOwner | null, DataError>>;
  /** Lo que esa persona puede ver (lo compartido y lo suyo). */
  readonly loadCalendarData: (owner: CalendarOwner) => Promise<Result<CalendarData, DataError>>;
}

const MONTHS_AHEAD = 12;

const monthlyDates = (day: number, from: CalendarDate, months: number): CalendarDate[] =>
  Array.from({ length: months }, (_, index) => {
    const month = from.addMonths(index);
    return CalendarDate.of(
      month.year,
      month.month,
      Math.min(day, CalendarDate.lastDayOfMonth(month.year, month.month).day),
    );
  }).filter((date) => !date.isBefore(from));

/** Eventos del calendario de la pareja: quincenas, pagos de tarjeta, metas y cumpleaños. */
export const buildCalendarEvents = (
  data: CalendarData,
  userId: string,
  today: CalendarDate,
): CalendarEvent[] => {
  const horizon = today.addMonths(MONTHS_AHEAD);
  const paydays = schedulesFor(data.schedules, userId)
    .flatMap((schedule) => schedule.paydaysIn({ start: today, end: horizon }))
    .map((date) => ({ uid: `payday-${date.toISO()}`, title: '💰 Día de pago', date }));

  const cardPayments = data.accounts
    .filter((account) => account.kind === 'credit' && account.paymentDueDay)
    .flatMap((account) =>
      monthlyDates(account.paymentDueDay ?? 1, today, MONTHS_AHEAD).map((date) => ({
        uid: `card-${account.id}-${date.toISO()}`,
        title: `💳 Pagar ${account.name}`,
        date,
      })),
    );

  const goals = data.goals.flatMap((goal) => [
    {
      uid: `goal-${goal.id}`,
      title: `🎯 ${goal.name}`,
      date: goal.dueDate,
      description: `Meta de ${formatPesos(goal.target)}`,
    },
    ...goal.milestones.map((milestone) => ({
      uid: `milestone-${milestone.id}`,
      title: `🎯 ${goal.name}: ${milestone.label}`,
      date: milestone.dueDate,
      description: `Apartar ${formatPesos(milestone.amount)}`,
    })),
  ]);

  const birthdays = data.people.map((person) => ({
    uid: `birthday-${person.id}`,
    title: `🎂 ${person.name}`,
    date: CalendarDate.of(person.birthYear ?? today.year, person.birthMonth, person.birthDay),
    yearly: true,
    ...(person.giftBudget ? { description: `Regalo: ${formatPesos(person.giftBudget)}` } : {}),
  }));

  return [...paydays, ...cardPayments, ...goals, ...birthdays];
};

export class GetCalendarFeed {
  constructor(private readonly ports: CalendarFeedPorts) {}

  async execute(token: string): Promise<Result<CalendarEvent[] | null, DataError>> {
    const owner = await this.ports.findCalendarOwner(await this.ports.hashToken(token));
    if (!owner.ok) return owner;
    if (!owner.value) return ok(null);
    const data = await this.ports.loadCalendarData(owner.value);
    if (!data.ok) return data;
    return ok(buildCalendarEvents(data.value, owner.value.userId, this.ports.clock.today()));
  }
}
