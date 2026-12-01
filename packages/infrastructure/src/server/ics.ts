import type { CalendarEvent } from '@nido/application';

const LINE_LIMIT = 74;

const escapeText = (text: string): string =>
  text.replace(/\\/g, '\\\\').replace(/;/g, ';').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Las líneas de iCalendar no pasan de 75 octetos; las largas siguen con un espacio. */
const fold = (line: string): string => {
  const chunks: string[] = [];
  let rest = line;
  while (rest.length > LINE_LIMIT) {
    chunks.push(rest.slice(0, LINE_LIMIT));
    rest = rest.slice(LINE_LIMIT);
  }
  chunks.push(rest);
  return chunks.join('\r\n ');
};

const compactDate = (iso: string): string => iso.replace(/-/g, '');

/** Calendario suscrito para iCloud (eventos de día completo). */
export const toICalendar = (
  events: readonly CalendarEvent[],
  name: string,
  generatedAt: Date,
): string => {
  const stamp = `${generatedAt.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Nido//Calendario//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(name)}`,
    'X-WR-TIMEZONE:America/Mexico_City',
    'REFRESH-INTERVAL;VALUE=DURATION:PT6H',
    'X-PUBLISHED-TTL:PT6H',
  ];
  for (const event of events) {
    const start = event.date.toISO();
    lines.push(
      'BEGIN:VEVENT',
      `UID:${event.uid}@nido`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compactDate(start)}`,
      `DTEND;VALUE=DATE:${compactDate(event.date.addDays(1).toISO())}`,
      `SUMMARY:${escapeText(event.title)}`,
      ...(event.description ? [`DESCRIPTION:${escapeText(event.description)}`] : []),
      ...(event.yearly ? ['RRULE:FREQ=YEARLY'] : []),
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return `${lines.map(fold).join('\r\n')}\r\n`;
};
