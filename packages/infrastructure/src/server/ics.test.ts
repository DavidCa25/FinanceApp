import { CalendarDate } from '@nido/domain';
import { describe, expect, it } from 'vitest';
import { toICalendar } from './ics';

describe('toICalendar', () => {
  it('genera eventos de día completo, con cumpleaños anuales y texto escapado', () => {
    const ics = toICalendar(
      [
        {
          uid: 'payday-2026-12-15',
          title: '💰 Día de pago',
          date: CalendarDate.parse('2026-12-15'),
        },
        {
          uid: 'birthday-p1',
          title: '🎂 Mamá',
          date: CalendarDate.parse('1968-02-29'),
          yearly: true,
          description: 'Regalo: $1,500; flores',
        },
      ],
      'Nido',
      new Date('2026-12-01T10:00:00Z'),
    );
    expect(ics).toContain('DTSTART;VALUE=DATE:20261215\r\nDTEND;VALUE=DATE:20261216');
    expect(ics).toContain('RRULE:FREQ=YEARLY');
    expect(ics).toContain('DESCRIPTION:Regalo: $1\\,500; flores');
    expect(ics).toContain('DTSTAMP:20261201T100000Z');
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
});
