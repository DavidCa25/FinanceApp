const MILLISECONDS_PER_DAY = 86_400_000;

export const Weekday = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
} as const;
export type Weekday = (typeof Weekday)[keyof typeof Weekday];

/**
 * Fecha de calendario sin hora ni zona horaria (ej. «15 de diciembre de 2026»).
 * Evita los errores de desfase de un día al trabajar con `Date` y zonas horarias.
 */
export class CalendarDate {
  private constructor(
    readonly year: number,
    /** Mes de 1 a 12. */
    readonly month: number,
    readonly day: number,
  ) {}

  /** Crea una fecha normalizando desbordes (ej. 31 de abril → 1 de mayo). */
  static of(year: number, month: number, day: number): CalendarDate {
    const utc = new Date(Date.UTC(year, month - 1, day));
    return new CalendarDate(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
  }

  /** Último día del mes (28, 29, 30 o 31). */
  static lastDayOfMonth(year: number, month: number): CalendarDate {
    return CalendarDate.of(year, month + 1, 0);
  }

  static parse(isoDate: string): CalendarDate {
    const [year, month, day] = isoDate.split('-').map(Number);
    return CalendarDate.of(year ?? Number.NaN, month ?? Number.NaN, day ?? Number.NaN);
  }

  addDays(days: number): CalendarDate {
    return CalendarDate.of(this.year, this.month, this.day + days);
  }

  /** Primer día del mes que queda `months` meses después. */
  addMonths(months: number): CalendarDate {
    return CalendarDate.of(this.year, this.month + months, 1);
  }

  /** El mismo día `months` meses después; si ese mes es más corto, su último día (31 ene → 28 feb). */
  plusMonthsKeepingDay(months: number): CalendarDate {
    const target = this.addMonths(months);
    const lastDay = CalendarDate.lastDayOfMonth(target.year, target.month).day;
    return CalendarDate.of(target.year, target.month, Math.min(this.day, lastDay));
  }

  weekday(): Weekday {
    return new Date(this.toEpochMilliseconds()).getUTCDay() as Weekday;
  }

  isWeekend(): boolean {
    const weekday = this.weekday();
    return weekday === Weekday.Saturday || weekday === Weekday.Sunday;
  }

  daysUntil(other: CalendarDate): number {
    return Math.round(
      (other.toEpochMilliseconds() - this.toEpochMilliseconds()) / MILLISECONDS_PER_DAY,
    );
  }

  compareTo(other: CalendarDate): number {
    return this.toEpochMilliseconds() - other.toEpochMilliseconds();
  }

  isBefore(other: CalendarDate): boolean {
    return this.compareTo(other) < 0;
  }

  isAfter(other: CalendarDate): boolean {
    return this.compareTo(other) > 0;
  }

  equals(other: CalendarDate): boolean {
    return this.compareTo(other) === 0;
  }

  toISO(): string {
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${this.year}-${pad(this.month)}-${pad(this.day)}`;
  }

  private toEpochMilliseconds(): number {
    return Date.UTC(this.year, this.month - 1, this.day);
  }
}

/** Rango de fechas inclusivo en ambos extremos. */
export interface DateRange {
  readonly start: CalendarDate;
  readonly end: CalendarDate;
}

export const isWithin = (date: CalendarDate, range: DateRange): boolean =>
  !date.isBefore(range.start) && !date.isAfter(range.end);
