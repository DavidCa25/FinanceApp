import {
  type CalendarDate,
  currentPayPeriod,
  DEFAULT_PAY_SCHEDULE_RECORD,
  type PayPeriod,
  type PaySchedule,
  payScheduleFromRecord,
} from '@nido/domain';
import type { MemberPaySchedule } from './planning';

/** Calendarios de una persona; si no ha configurado nada, se usa 15 y último. */
export const schedulesFor = (all: readonly MemberPaySchedule[], userId: string): PaySchedule[] => {
  const mine = all.filter((schedule) => schedule.userId === userId);
  const records =
    mine.length > 0 ? mine.map((schedule) => schedule.record) : [DEFAULT_PAY_SCHEDULE_RECORD];
  return records.map(payScheduleFromRecord);
};

/** Periodo de pago vigente de la persona; si no se puede calcular, el mes en curso. */
export const periodFor = (schedules: readonly PaySchedule[], today: CalendarDate): PayPeriod => {
  const period = currentPayPeriod(schedules, today);
  if (period) return period;
  const start = today.addDays(1 - today.day);
  return { payday: start, range: { start, end: start.addMonths(1).addDays(-1) } };
};
