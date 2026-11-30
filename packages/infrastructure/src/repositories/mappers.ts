import { CalendarDate, Money } from '@nido/domain';

/** Convierte centavos guardados en la base a `Money` (los datos ya vienen validados por la BD). */
export const moneyFromCents = (cents: number | string): Money => {
  const result = Money.fromCents(Number(cents));
  return result.ok ? result.value : Money.zero();
};

export const optionalMoney = (cents: number | string | null): Money | undefined =>
  cents === null ? undefined : moneyFromCents(cents);

export const dateFromIso = (iso: string): CalendarDate => CalendarDate.parse(iso.slice(0, 10));

/** Quita las llaves con `undefined` (compatibilidad con `exactOptionalPropertyTypes`). */
export const compact = <T extends Record<string, unknown>>(object: T): T =>
  Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined)) as T;
