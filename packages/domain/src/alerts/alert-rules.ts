import { formatPesos } from '../money/format-pesos';
import { Money } from '../money/money';
import type { Alert, AlertRule, AlertThresholds, HouseholdSnapshot } from './alert';

const PERCENT = 100;

const percentOf = (part: Money, whole: Money): number =>
  whole.cents > 0 ? Math.round((part.cents / whole.cents) * PERCENT) : 0;

/** Por cada tarjeta: no gastar con crédito más del 30 % de lo que entra en la quincena. */
export const creditVsIncomeRule: AlertRule = {
  id: 'credit-vs-income',
  evaluate: (snapshot, thresholds) =>
    snapshot.cards
      .filter((card) => card.kind === 'credit')
      .map((card) => ({ card, percent: percentOf(card.spentThisPeriod, card.referenceIncome) }))
      .filter(
        ({ card, percent }) =>
          card.referenceIncome.cents > 0 && percent > thresholds.creditVsIncomePercent,
      )
      .map(
        ({ card, percent }): Alert => ({
          ruleId: 'credit-vs-income',
          audienceUserId: card.privateOwnerId,
          severity: 'warning',
          dedupeKey: `credit-vs-income:${card.id}:${snapshot.periodKey}`,
          title: `${card.name}: ${percent} % de tu ingreso`,
          body: `Llevas ${formatPesos(card.spentThisPeriod)} con esta tarjeta en la quincena. La regla es no pasar del ${thresholds.creditVsIncomePercent} %.`,
          subjectId: card.id,
        }),
      ),
};

/** Tarjeta usada a 70 % o más de su límite. */
export const cardNearLimitRule: AlertRule = {
  id: 'card-near-limit',
  evaluate: (snapshot, thresholds) =>
    snapshot.cards.flatMap((card): Alert[] => {
      if (!card.limit || !card.usedOfLimit) return [];
      const percent = percentOf(card.usedOfLimit, card.limit);
      if (percent < thresholds.cardLimitPercent) return [];
      return [
        {
          ruleId: 'card-near-limit',
          audienceUserId: card.privateOwnerId,
          severity: percent >= PERCENT ? 'danger' : 'warning',
          dedupeKey: `card-near-limit:${card.id}:${snapshot.periodKey}`,
          title: `${card.name} al ${percent} % del límite`,
          body: `Usado ${formatPesos(card.usedOfLimit)} de ${formatPesos(card.limit)}. Arriba del ${thresholds.cardLimitPercent} % baja tu historial de crédito.`,
          subjectId: card.id,
        },
      ];
    }),
};

export const smallSpendCapRule: AlertRule = {
  id: 'small-spend-cap',
  evaluate: (snapshot) =>
    snapshot.smallSpendCap.cents > 0 &&
    snapshot.smallSpendTotal.compareTo(snapshot.smallSpendCap) > 0
      ? [
          {
            ruleId: 'small-spend-cap',
            audienceUserId: null,
            severity: 'warning',
            dedupeKey: `small-spend-cap:${snapshot.periodKey}`,
            title: 'Gastos hormiga arriba del tope',
            body: `Van ${formatPesos(snapshot.smallSpendTotal)} en cafecitos, antojos y similares; tu tope es ${formatPesos(snapshot.smallSpendCap)}.`,
            subjectId: null,
          },
        ]
      : [],
};

export const installmentsVsIncomeRule: AlertRule = {
  id: 'installments-vs-income',
  evaluate: (snapshot, thresholds) => {
    const percent = percentOf(snapshot.monthlyInstallments, snapshot.monthlyIncome);
    if (snapshot.monthlyIncome.cents === 0 || percent <= thresholds.installmentsVsIncomePercent)
      return [];
    return [
      {
        ruleId: 'installments-vs-income',
        audienceUserId: null,
        severity: 'warning',
        dedupeKey: `installments-vs-income:${snapshot.periodKey}`,
        title: `Meses sin intereses: ${percent} % de tu ingreso`,
        body: `Pagas ${formatPesos(snapshot.monthlyInstallments)} al mes en MSI. Lo sano es no pasar del ${thresholds.installmentsVsIncomePercent} %.`,
        subjectId: null,
      },
    ];
  },
};

export const tooManySubscriptionsRule: AlertRule = {
  id: 'too-many-subscriptions',
  evaluate: (snapshot, thresholds) => {
    const byKind = new Map<string, typeof snapshot.subscriptions>();
    for (const subscription of snapshot.subscriptions) {
      byKind.set(subscription.kind, [...(byKind.get(subscription.kind) ?? []), subscription]);
    }
    return [...byKind].flatMap(([kind, items]): Alert[] => {
      if (items.length <= thresholds.maxSubscriptionsPerKind) return [];
      const total = items.reduce((sum, item) => sum.add(item.monthlyCost), Money.zero());
      return [
        {
          ruleId: 'too-many-subscriptions',
          audienceUserId: null,
          severity: 'info',
          dedupeKey: `too-many-subscriptions:${kind}:${snapshot.periodKey}`,
          title: `${items.length} suscripciones de ${kind}`,
          body: `${items.map((item) => item.merchant).join(', ')} suman ${formatPesos(total)} al mes. ¿Las usan todas?`,
          subjectId: null,
        },
      ];
    });
  },
};

export const cardPaymentDueRule: AlertRule = {
  id: 'card-payment-due',
  evaluate: (snapshot, thresholds) =>
    snapshot.cards.flatMap((card): Alert[] => {
      if (card.daysToPayment === null || !card.paymentDue || card.paymentDue.isZero()) return [];
      if (card.daysToPayment < 0 || card.daysToPayment > thresholds.paymentReminderDays) return [];
      return [
        {
          ruleId: 'card-payment-due',
          audienceUserId: card.privateOwnerId,
          severity: card.daysToPayment === 0 ? 'danger' : 'warning',
          dedupeKey: `card-payment-due:${card.id}:${snapshot.periodKey}`,
          title:
            card.daysToPayment === 0
              ? `Hoy vence el pago de ${card.name}`
              : `Pago de ${card.name} en ${card.daysToPayment} días`,
          body: `Paga ${formatPesos(card.paymentDue)} para no generar intereses.`,
          subjectId: card.id,
        },
      ];
    }),
};

/** «Ya se acabó lo de Diversión»: un concepto del presupuesto llegó a su tope en el periodo. */
export const budgetExceededRule: AlertRule = {
  id: 'budget-exceeded',
  evaluate: (snapshot) =>
    snapshot.budgets
      .filter((budget) => budget.budget.cents > 0 && budget.spent.compareTo(budget.budget) >= 0)
      .map(
        (budget): Alert => ({
          ruleId: 'budget-exceeded',
          audienceUserId: null,
          severity: budget.spent.compareTo(budget.budget) > 0 ? 'warning' : 'info',
          dedupeKey: `budget-exceeded:${budget.concept}:${snapshot.periodKey}`,
          title: `Se acabó lo de ${budget.label}`,
          body: `Llevan ${formatPesos(budget.spent)} de ${formatPesos(budget.budget)} en esta quincena.`,
          subjectId: null,
        }),
      ),
};

export const DEFAULT_ALERT_RULES: readonly AlertRule[] = [
  creditVsIncomeRule,
  cardNearLimitRule,
  smallSpendCapRule,
  installmentsVsIncomeRule,
  tooManySubscriptionsRule,
  cardPaymentDueRule,
  budgetExceededRule,
];

/** Corre todas las reglas activas y devuelve los avisos, los más graves primero. */
export const evaluateAlerts = (
  snapshot: HouseholdSnapshot,
  thresholds: AlertThresholds,
  rules: readonly AlertRule[] = DEFAULT_ALERT_RULES,
): Alert[] => {
  const severityOrder = { danger: 0, warning: 1, info: 2 } as const;
  return rules
    .flatMap((rule) => rule.evaluate(snapshot, thresholds))
    .sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
};
