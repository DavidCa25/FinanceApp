import type { CalendarDate, Weekday } from '../calendar/calendar-date';
import type { CategoryId } from '../categories/category';
import { Money } from '../money/money';

/** Un gasto confirmado, lo que necesitan los patrones. */
export interface SpendingEvent {
  readonly amount: Money;
  readonly day: CalendarDate;
  readonly categoryId: CategoryId | null;
  readonly merchant: string;
}

const DAYS_IN_WEEK = 7;
/** Un día «pico» gasta al menos 1.5 veces lo de un día promedio. */
const PEAK_RATIO = 1.5;
/** Se necesitan varias semanas de historia para hablar de patrones. */
const MIN_WEEKS_FOR_PATTERN = 3;

export interface WeekdayPeak {
  readonly weekday: Weekday;
  readonly ratio: number;
  readonly averageOnPeak: Money;
}

/** ¿Hay un día de la semana en que gastan bastante más? (ej. viernes). */
export const findWeekdayPeak = (events: readonly SpendingEvent[]): WeekdayPeak | null => {
  if (events.length === 0) return null;
  const days = new Set(events.map((event) => event.day.toISO()));
  const sorted = [...events].sort((a, b) => a.day.compareTo(b.day));
  const first = sorted[0]?.day;
  const last = sorted.at(-1)?.day;
  if (!first || !last) return null;
  const spanDays = first.daysUntil(last) + 1;
  const weeks = spanDays / DAYS_IN_WEEK;
  if (weeks < MIN_WEEKS_FOR_PATTERN || days.size < DAYS_IN_WEEK) return null;

  const totals = new Map<Weekday, number>();
  for (const event of events) {
    totals.set(event.day.weekday(), (totals.get(event.day.weekday()) ?? 0) + event.amount.cents);
  }
  const total = [...totals.values()].reduce((sum, cents) => sum + cents, 0);
  const averagePerWeekday = total / DAYS_IN_WEEK;
  let peak: { weekday: Weekday; cents: number } | null = null;
  for (const [weekday, cents] of totals) if (!peak || cents > peak.cents) peak = { weekday, cents };
  if (!peak || averagePerWeekday <= 0) return null;
  const ratio = Math.round((peak.cents / averagePerWeekday) * 10) / 10;
  if (ratio < PEAK_RATIO) return null;
  const averageOnPeak = Money.fromCents(Math.round(peak.cents / weeks));
  return {
    weekday: peak.weekday,
    ratio,
    averageOnPeak: averageOnPeak.ok ? averageOnPeak.value : Money.zero(),
  };
};

export interface CategoryChange {
  readonly categoryId: CategoryId;
  readonly current: Money;
  readonly usual: Money;
  readonly changePercent: number;
}

/** Cambio mínimo para mencionarlo (y monto mínimo, para no hablar de $20). */
const NOTABLE_CHANGE_PERCENT = 30;
const NOTABLE_AMOUNT_CENTS = 50_000;
const PERCENT = 100;

const totalsByCategory = (events: readonly SpendingEvent[]): Map<CategoryId, number> => {
  const totals = new Map<CategoryId, number>();
  for (const event of events) {
    if (!event.categoryId) continue;
    totals.set(event.categoryId, (totals.get(event.categoryId) ?? 0) + event.amount.cents);
  }
  return totals;
};

/**
 * Compara este periodo con el promedio de periodos anteriores (mismo tamaño) por categoría.
 * Solo devuelve cambios notables, el mayor primero.
 */
export const categoryChanges = (
  current: readonly SpendingEvent[],
  previousPeriods: ReadonlyArray<readonly SpendingEvent[]>,
): CategoryChange[] => {
  if (previousPeriods.length === 0) return [];
  const now = totalsByCategory(current);
  const before = previousPeriods.map(totalsByCategory);
  const changes: CategoryChange[] = [];
  for (const [categoryId, cents] of now) {
    const usualCents =
      before.reduce((sum, totals) => sum + (totals.get(categoryId) ?? 0), 0) /
      previousPeriods.length;
    if (usualCents <= 0) continue;
    const changePercent = Math.round(((cents - usualCents) / usualCents) * PERCENT);
    if (
      Math.abs(changePercent) < NOTABLE_CHANGE_PERCENT ||
      Math.abs(cents - usualCents) < NOTABLE_AMOUNT_CENTS
    )
      continue;
    const currentMoney = Money.fromCents(cents);
    const usualMoney = Money.fromCents(Math.round(usualCents));
    if (!currentMoney.ok || !usualMoney.ok) continue;
    changes.push({
      categoryId,
      current: currentMoney.value,
      usual: usualMoney.value,
      changePercent,
    });
  }
  return changes.sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent));
};

/** A este ritmo, ¿cuánto habrán gastado al terminar el periodo? */
export const projectPeriodSpending = (
  spentSoFar: Money,
  daysElapsed: number,
  totalDays: number,
): Money =>
  daysElapsed <= 0 || totalDays <= 0 ? spentSoFar : spentSoFar.multiply(totalDays / daysElapsed);
