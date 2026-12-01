import type { Money } from '../money/money';
import { textSimilarity } from './text-similarity';

const MILLISECONDS_PER_HOUR = 3_600_000;
/** Dos avisos del mismo cargo llegan, a lo mucho, con dos días de diferencia. */
export const DEDUPE_WINDOW_HOURS = 48;
/** Desde este parecido de comercio se considera el mismo cargo sin preguntar. */
export const SAME_MERCHANT_SIMILARITY = 0.3;

/** Lo mínimo para comparar dos cargos que llegaron por canales distintos. */
export interface ChargeFingerprint {
  readonly id: string;
  readonly amount: Money;
  readonly occurredAtMs: number;
  readonly accountId: string | null;
  readonly cardLast4: string | null;
  readonly merchant: string;
}

export type DedupeVerdict =
  | { readonly kind: 'new' }
  | { readonly kind: 'duplicate'; readonly matchId: string }
  | { readonly kind: 'possible-duplicate'; readonly matchId: string };

const withinWindow = (a: ChargeFingerprint, b: ChargeFingerprint): boolean =>
  Math.abs(a.occurredAtMs - b.occurredAtMs) <= DEDUPE_WINDOW_HOURS * MILLISECONDS_PER_HOUR;

/** Misma cuenta, misma terminación, o al menos uno de los dos no sabe de qué tarjeta vino. */
const compatibleAccounts = (a: ChargeFingerprint, b: ChargeFingerprint): boolean => {
  if (a.accountId && b.accountId) return a.accountId === b.accountId;
  if (a.cardLast4 && b.cardLast4) return a.cardLast4 === b.cardLast4;
  return true;
};

const sameMerchant = (a: ChargeFingerprint, b: ChargeFingerprint): boolean =>
  !a.merchant || !b.merchant || textSimilarity(a.merchant, b.merchant) >= SAME_MERCHANT_SIMILARITY;

/**
 * ¿Ya registramos este cargo? Mismo monto exacto, cuenta compatible y ≤ 48 h.
 * Si además el comercio se parece, es duplicado; si no, se marca «¿duplicado?» para que decidan.
 */
export const findDuplicate = (
  candidate: ChargeFingerprint,
  existing: readonly ChargeFingerprint[],
): DedupeVerdict => {
  const matches = existing
    .filter(
      (other) =>
        other.id !== candidate.id &&
        other.amount.equals(candidate.amount) &&
        withinWindow(candidate, other) &&
        compatibleAccounts(candidate, other),
    )
    .sort(
      (a, b) =>
        Math.abs(a.occurredAtMs - candidate.occurredAtMs) -
        Math.abs(b.occurredAtMs - candidate.occurredAtMs),
    );
  const sure = matches.find((other) => sameMerchant(candidate, other));
  if (sure) return { kind: 'duplicate', matchId: sure.id };
  const [closest] = matches;
  return closest ? { kind: 'possible-duplicate', matchId: closest.id } : { kind: 'new' };
};
