import type { CalendarDate, DateRange } from '../calendar/calendar-date';
import type { PaydayRule } from './payday-rules';

/** Qué hacer cuando el día de pago cae en fin de semana o día festivo. */
export type NonWorkingDayPolicy = 'previous-business-day' | 'next-business-day' | 'keep';

export interface PayScheduleProps {
  readonly rule: PaydayRule;
  readonly nonWorkingDayPolicy: NonWorkingDayPolicy;
  readonly effectiveFrom: CalendarDate;
  /** Vacío mientras siga vigente; se llena al cambiar de trabajo. */
  readonly effectiveTo?: CalendarDate;
}

export interface Holidays {
  isHoliday(date: CalendarDate): boolean;
}

export const noHolidays: Holidays = { isHoliday: () => false };

/** Fechas reales en que una persona cobra, configurables y con historial de vigencia. */
export class PaySchedule {
  constructor(private readonly props: PayScheduleProps) {}

  get rule(): PaydayRule {
    return this.props.rule;
  }

  paydaysIn(range: DateRange, holidays: Holidays = noHolidays): CalendarDate[] {
    const effectiveRange = this.clampToValidity(range);
    if (!effectiveRange) return [];

    return this.props.rule
      .nominalPaydaysIn(effectiveRange)
      .map((date) => this.adjustToBusinessDay(date, holidays));
  }

  private clampToValidity(range: DateRange): DateRange | undefined {
    const { effectiveFrom, effectiveTo } = this.props;
    const start = range.start.isBefore(effectiveFrom) ? effectiveFrom : range.start;
    const end = effectiveTo?.isBefore(range.end) ? effectiveTo : range.end;
    return start.isAfter(end) ? undefined : { start, end };
  }

  private adjustToBusinessDay(date: CalendarDate, holidays: Holidays): CalendarDate {
    const step = this.stepFor(this.props.nonWorkingDayPolicy);
    if (step === 0) return date;

    let adjusted = date;
    while (adjusted.isWeekend() || holidays.isHoliday(adjusted)) {
      adjusted = adjusted.addDays(step);
    }
    return adjusted;
  }

  private stepFor(policy: NonWorkingDayPolicy): -1 | 0 | 1 {
    switch (policy) {
      case 'previous-business-day':
        return -1;
      case 'next-business-day':
        return 1;
      case 'keep':
        return 0;
    }
  }
}

/** Periodo entre dos días de pago: del día que se cobra al día anterior al siguiente cobro. */
export interface PayPeriod {
  readonly payday: CalendarDate;
  readonly range: DateRange;
}

export const payPeriodsFrom = (paydays: readonly CalendarDate[]): PayPeriod[] =>
  paydays.slice(0, -1).flatMap((payday, index) => {
    const next = paydays[index + 1];
    return next ? [{ payday, range: { start: payday, end: next.addDays(-1) } }] : [];
  });
