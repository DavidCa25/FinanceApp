import type { CalendarDate } from '@nido/domain';

/** Puerto de tiempo: permite probar los casos de uso con una fecha fija. */
export interface Clock {
  now(): Date;
  today(): CalendarDate;
}
