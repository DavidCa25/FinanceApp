import type { CalendarDate } from '../calendar/calendar-date';
import { merchantKey } from '../capture/text-similarity';
import { Money } from '../money/money';

/** Un cargo pasado, lo único que necesita el detector de suscripciones. */
export interface PastCharge {
  readonly merchant: string;
  readonly amount: Money;
  readonly date: CalendarDate;
}

export type RecurringCadence = 'monthly' | 'yearly';

export interface RecurringCharge {
  readonly merchantKey: string;
  readonly merchant: string;
  readonly amount: Money;
  readonly cadence: RecurringCadence;
  readonly occurrences: number;
  readonly lastDate: CalendarDate;
  readonly nextExpected: CalendarDate;
}

/** Ventanas de días entre cobros para reconocer cada frecuencia. */
const CADENCE_DAYS: Readonly<Record<RecurringCadence, { min: number; max: number }>> = {
  monthly: { min: 26, max: 35 },
  yearly: { min: 350, max: 380 },
};
const MONTHS_PER_CADENCE: Readonly<Record<RecurringCadence, number>> = { monthly: 1, yearly: 12 };
/** Una suscripción puede variar un poco (IVA, tipo de cambio): ±10 %. */
const AMOUNT_TOLERANCE = 0.1;
const MIN_OCCURRENCES = 2;

const similarAmount = (a: Money, b: Money): boolean =>
  Math.abs(a.cents - b.cents) <= Math.max(a.cents, b.cents) * AMOUNT_TOLERANCE;

const cadenceOf = (gapDays: number): RecurringCadence | null => {
  for (const cadence of Object.keys(CADENCE_DAYS) as RecurringCadence[]) {
    const window = CADENCE_DAYS[cadence];
    if (gapDays >= window.min && gapDays <= window.max) return cadence;
  }
  return null;
};

const groupByMerchant = (charges: readonly PastCharge[]): Map<string, PastCharge[]> => {
  const groups = new Map<string, PastCharge[]>();
  for (const charge of charges) {
    const key = merchantKey(charge.merchant);
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), charge]);
  }
  return groups;
};

const detectInGroup = (key: string, charges: readonly PastCharge[]): RecurringCharge | null => {
  const sorted = [...charges].sort((a, b) => a.date.compareTo(b.date));
  const last = sorted.at(-1);
  if (!last || sorted.length < MIN_OCCURRENCES) return null;

  const run: PastCharge[] = [last];
  let cadence: RecurringCadence | null = null;
  for (let index = sorted.length - 2; index >= 0; index -= 1) {
    const previous = sorted[index];
    const next = run[0];
    if (!previous || !next || !similarAmount(previous.amount, last.amount)) continue;
    const gapCadence = cadenceOf(previous.date.daysUntil(next.date));
    if (!gapCadence || (cadence && gapCadence !== cadence)) continue;
    cadence = gapCadence;
    run.unshift(previous);
  }
  if (!cadence || run.length < MIN_OCCURRENCES) return null;

  return {
    merchantKey: key,
    merchant: last.merchant,
    amount: last.amount,
    cadence,
    occurrences: run.length,
    lastDate: last.date,
    nextExpected: last.date.plusMonthsKeepingDay(MONTHS_PER_CADENCE[cadence]),
  };
};

/** Detecta suscripciones y gastos anuales: mismo comercio, monto parecido, cada mes o cada año. */
export const detectRecurringCharges = (charges: readonly PastCharge[]): RecurringCharge[] =>
  [...groupByMerchant(charges)]
    .map(([key, group]) => detectInGroup(key, group))
    .filter((charge): charge is RecurringCharge => charge !== null);

/** Lo que cuestan al mes todas las suscripciones (las anuales prorrateadas). */
export const monthlyRecurringCost = (charges: readonly RecurringCharge[]): Money =>
  charges.reduce(
    (sum, charge) =>
      sum.add(
        charge.cadence === 'monthly'
          ? charge.amount
          : charge.amount.multiply(1 / MONTHS_PER_CADENCE.yearly),
      ),
    Money.zero(),
  );

/** Tipo de suscripción, para avisar cuando hay demasiadas del mismo. */
export type SubscriptionKind = 'streaming' | 'music' | 'software' | 'gym' | 'telecom' | 'other';

const SUBSCRIPTION_KINDS: ReadonlyArray<{ kind: SubscriptionKind; pattern: RegExp }> = [
  { kind: 'music', pattern: /spotify|apple\s*music|deezer|youtube\s*music|tidal/i },
  {
    kind: 'streaming',
    pattern:
      /netflix|disney|max\b|hbo|prime\s*video|paramount|vix|crunchyroll|apple\s*tv|star\s*\+|claro\s*video|youtube\s*premium/i,
  },
  {
    kind: 'software',
    pattern:
      /icloud|google\s*(?:one|cloud|storage)|microsoft|office|adobe|canva|chatgpt|openai|claude|anthropic|notion|dropbox/i,
  },
  { kind: 'gym', pattern: /smart\s*fit|sport\s*city|gym|gimnasio|anytime|energy\s*fitness/i },
  { kind: 'telecom', pattern: /telcel|at&t|movistar|izzi|totalplay|telmex|megacable|bait/i },
];

export const subscriptionKind = (merchant: string): SubscriptionKind =>
  SUBSCRIPTION_KINDS.find((entry) => entry.pattern.test(merchant))?.kind ?? 'other';
