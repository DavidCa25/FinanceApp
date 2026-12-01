import type { CalendarDate, CategoryId, DailyTip, Money, Result, TipFeedback } from '@nido/domain';
import type { HouseholdData } from '../jobs/household-snapshot';
import type { DataError } from '../shared/errors';

/** Todo lo que el consejero lee de un hogar. */
export interface AdvisorData extends HouseholdData {
  readonly investedTotal: Money;
  /** Lo que les deben menos lo que deben a terceros. */
  readonly loansNet: Money;
  readonly categoryNames: ReadonlyMap<CategoryId, string>;
}

export interface StoredTip extends DailyTip {
  readonly id: string;
  readonly date: CalendarDate;
  readonly feedback: TipFeedback | null;
  readonly baseline: number | null;
}

/** Consejos del usuario con sesión (RLS: cada quien ve solo los suyos). */
export interface TipRepository {
  /** Últimos consejos, del más reciente al más viejo. */
  history(): Promise<Result<StoredTip[], DataError>>;
  /** Guarda el consejo del día; si ya había uno ese día, devuelve el existente. */
  saveForDate(tip: DailyTip, date: CalendarDate): Promise<Result<StoredTip, DataError>>;
  answer(
    id: string,
    feedback: TipFeedback,
    baseline: number | null,
  ): Promise<Result<void, DataError>>;
}
