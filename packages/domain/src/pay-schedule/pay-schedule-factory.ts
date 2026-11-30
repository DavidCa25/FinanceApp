import { CalendarDate } from '../calendar/calendar-date';
import { type NonWorkingDayPolicy, PaySchedule } from './pay-schedule';
import { type DayOfMonth, DaysOfMonthRule, EveryNWeeksRule, type PaydayRule } from './payday-rules';

export type PayFrequency = 'semi_monthly' | 'monthly' | 'weekly' | 'biweekly';

/** Forma en que se guarda un calendario de pago (ver tabla `pay_schedules`). */
export interface PayScheduleRecord {
  readonly frequency: PayFrequency;
  /** Días del mes; 31 representa «último día». */
  readonly days: readonly number[] | null;
  readonly anchorDate: string | null;
  readonly nonWorkingDayPolicy: NonWorkingDayPolicy;
  readonly effectiveFrom: string;
  readonly effectiveTo: string | null;
}

const LAST_DAY_MARKER = 31;
const WEEKS_PER_FORTNIGHT = 2;

const toDayOfMonth = (day: number): DayOfMonth => (day >= LAST_DAY_MARKER ? 'last' : day);

const ruleFor = (record: PayScheduleRecord): PaydayRule => {
  switch (record.frequency) {
    case 'semi_monthly':
    case 'monthly':
      return new DaysOfMonthRule((record.days ?? []).map(toDayOfMonth));
    case 'weekly':
      return new EveryNWeeksRule(CalendarDate.parse(record.anchorDate ?? record.effectiveFrom), 1);
    case 'biweekly':
      return new EveryNWeeksRule(
        CalendarDate.parse(record.anchorDate ?? record.effectiveFrom),
        WEEKS_PER_FORTNIGHT,
      );
  }
};

/** Factory: construye el `PaySchedule` de dominio a partir de lo guardado en la base. */
export const payScheduleFromRecord = (record: PayScheduleRecord): PaySchedule =>
  new PaySchedule({
    rule: ruleFor(record),
    nonWorkingDayPolicy: record.nonWorkingDayPolicy,
    effectiveFrom: CalendarDate.parse(record.effectiveFrom),
    ...(record.effectiveTo ? { effectiveTo: CalendarDate.parse(record.effectiveTo) } : {}),
  });

/** Calendario por defecto: 15 y último, adelantando al día hábil anterior. */
export const DEFAULT_PAY_SCHEDULE_RECORD: PayScheduleRecord = {
  frequency: 'semi_monthly',
  days: [15, LAST_DAY_MARKER],
  anchorDate: null,
  nonWorkingDayPolicy: 'previous-business-day',
  effectiveFrom: '2000-01-01',
  effectiveTo: null,
};
