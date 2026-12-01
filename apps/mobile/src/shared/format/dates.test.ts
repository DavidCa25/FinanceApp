import {
  formatDayLabel,
  formatIsoDate,
  formatShortDate,
  toIsoDateInput,
  withIsoDate,
} from './dates';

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

describe('cambiar la fecha de un movimiento', () => {
  const original = new Date(2026, 11, 5, 14, 30);

  test('conserva la hora al cambiar el día', () => {
    const changed = withIsoDate(original, '2026-11-28');
    expect(changed?.getDate()).toBe(28);
    expect(changed?.getMonth()).toBe(10);
    expect(changed?.getHours()).toBe(14);
    expect(changed?.getMinutes()).toBe(30);
  });

  test('rechaza fechas que no existen', () => {
    expect(withIsoDate(original, '2026-02-30')).toBeNull();
    expect(withIsoDate(original, 'ayer')).toBeNull();
  });

  test('da el formato del campo de fecha', () => {
    expect(toIsoDateInput(original)).toBe('2026-12-05');
  });
});
