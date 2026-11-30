import { formatDayLabel, formatIsoDate, formatShortDate } from './dates';

describe('fechas', () => {
  const today = new Date(2026, 11, 6, 12);

  test('etiquetas de día', () => {
    expect(formatDayLabel(new Date(2026, 11, 6, 9), today)).toBe('Hoy · 6 dic');
    expect(formatDayLabel(new Date(2026, 11, 5, 23), today)).toBe('Ayer · 5 dic');
    expect(formatDayLabel(new Date(2026, 10, 20), today)).toBe('20 nov');
  });

  test('año distinto y fechas ISO', () => {
    expect(formatShortDate(new Date(2027, 7, 14), today)).toBe('14 ago 2027');
    expect(formatIsoDate('2027-03-15')).toBe('15 mar 2027');
  });
});
