import type { Money } from '../money/money';

export type AlertSeverity = 'info' | 'warning' | 'danger';

/** Reglas de libros de finanzas personales que generan avisos. */
export const ALERT_RULE_IDS = [
  'credit-vs-income',
  'card-near-limit',
  'small-spend-cap',
  'installments-vs-income',
  'too-many-subscriptions',
  'card-payment-due',
  'budget-exceeded',
] as const;
export type AlertRuleId = (typeof ALERT_RULE_IDS)[number];

export interface Alert {
  readonly ruleId: AlertRuleId;
  /** Nulo: para los dos. Con valor: solo para esa persona (ej. su tarjeta privada). */
  readonly audienceUserId: string | null;
  readonly severity: AlertSeverity;
  /** Clave estable para no repetir el mismo aviso (regla + objeto + periodo). */
  readonly dedupeKey: string;
  readonly title: string;
  readonly body: string;
  readonly subjectId: string | null;
}

/** Lo que necesita saber el motor de alertas de un hogar en el periodo actual. */
export interface CardSnapshot {
  readonly id: string;
  /** Dueño, solo si la tarjeta es privada (el aviso le llega solo a esa persona). */
  readonly privateOwnerId: string | null;
  readonly name: string;
  readonly kind: 'credit' | 'debit';
  readonly spentThisPeriod: Money;
  /** Ingreso del periodo de quien usa la tarjeta (con eso se mide el 30 %). */
  readonly referenceIncome: Money;
  readonly usedOfLimit: Money | null;
  readonly limit: Money | null;
  readonly daysToPayment: number | null;
  readonly paymentDue: Money | null;
}

export interface SubscriptionSnapshot {
  readonly merchant: string;
  readonly kind: string;
  readonly monthlyCost: Money;
}

/** Un concepto del presupuesto en el periodo actual. */
export interface BudgetSnapshot {
  readonly concept: string;
  readonly label: string;
  readonly budget: Money;
  readonly spent: Money;
}

export interface HouseholdSnapshot {
  readonly periodKey: string;
  readonly periodIncome: Money;
  readonly cards: readonly CardSnapshot[];
  readonly smallSpendTotal: Money;
  readonly smallSpendCap: Money;
  readonly monthlyInstallments: Money;
  readonly monthlyIncome: Money;
  readonly subscriptions: readonly SubscriptionSnapshot[];
  readonly budgets: readonly BudgetSnapshot[];
}

/** Umbrales configurables por hogar (tabla `rule_settings`). */
export interface AlertThresholds {
  /** Gasto con crédito sobre el ingreso del periodo (regla del 30 %). */
  readonly creditVsIncomePercent: number;
  /** Uso del límite de una tarjeta. */
  readonly cardLimitPercent: number;
  /** MSI sobre el ingreso mensual (regla del 20 %). */
  readonly installmentsVsIncomePercent: number;
  /** Cuántas suscripciones del mismo tipo ya son demasiadas. */
  readonly maxSubscriptionsPerKind: number;
  /** Días antes del pago de tarjeta para avisar. */
  readonly paymentReminderDays: number;
}

export const DEFAULT_ALERT_THRESHOLDS: AlertThresholds = {
  creditVsIncomePercent: 30,
  cardLimitPercent: 70,
  installmentsVsIncomePercent: 20,
  maxSubscriptionsPerKind: 3,
  paymentReminderDays: 3,
};

/** Specification: cada regla mira el estado del hogar y devuelve sus avisos. */
export interface AlertRule {
  readonly id: AlertRuleId;
  evaluate(snapshot: HouseholdSnapshot, thresholds: AlertThresholds): readonly Alert[];
}
