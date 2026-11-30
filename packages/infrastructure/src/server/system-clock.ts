import type { Clock } from '@nido/application';
import { CalendarDate } from '@nido/domain';

/** Reloj real en la zona horaria de México (las quincenas se cuentan en hora local). */
export const createSystemClock = (timeZone = 'America/Mexico_City'): Clock => ({
  now: () => new Date(),
  today: () => {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    return CalendarDate.parse(parts);
  },
});
