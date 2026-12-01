import { describe, expect, it } from 'vitest';
import { Money } from '../money/money';
import { type CardSnapshot, DEFAULT_ALERT_THRESHOLDS, type HouseholdSnapshot } from './alert';
import { evaluateAlerts } from './alert-rules';

const pesos = (value: number) => {
  const money = Money.fromPesos(value);
  if (!money.ok) throw new Error('monto inválido');
  return money.value;
};

const card = (overrides: Partial<CardSnapshot>): CardSnapshot => ({
  id: 'bbva',
  privateOwnerId: null,
  name: 'BBVA Azul',
  kind: 'credit',
  spentThisPeriod: Money.zero(),
  referenceIncome: pesos(10_000),
  usedOfLimit: null,
  limit: null,
  daysToPayment: null,
  paymentDue: null,
  ...overrides,
});

const snapshot = (overrides: Partial<HouseholdSnapshot>): HouseholdSnapshot => ({
  periodKey: '2026-11-B',
  periodIncome: pesos(10_000),
  cards: [],
  smallSpendTotal: Money.zero(),
  smallSpendCap: pesos(800),
  monthlyInstallments: Money.zero(),
  monthlyIncome: pesos(20_000),
  subscriptions: [],
  budgets: [],
  ...overrides,
});

const ruleIds = (state: HouseholdSnapshot) =>
  evaluateAlerts(state, DEFAULT_ALERT_THRESHOLDS).map((alert) => alert.ruleId);

describe('evaluateAlerts', () => {
  it('un hogar sano no recibe avisos', () => {
    expect(ruleIds(snapshot({ cards: [card({ spentThisPeriod: pesos(1_000) })] }))).toEqual([]);
  });

  it('avisa por tarjeta cuando el crédito pasa del 30 % del ingreso', () => {
    const alerts = evaluateAlerts(
      snapshot({
        cards: [
          card({ spentThisPeriod: pesos(3_500) }),
          card({ id: 'debito', kind: 'debit', spentThisPeriod: pesos(9_000) }),
        ],
      }),
      DEFAULT_ALERT_THRESHOLDS,
    );
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ ruleId: 'credit-vs-income', subjectId: 'bbva' });
    expect(alerts[0]?.title).toBe('BBVA Azul: 35 % de tu ingreso');
  });

  it('tarjeta sobre el límite es peligro y va primero', () => {
    const alerts = evaluateAlerts(
      snapshot({
        smallSpendTotal: pesos(900),
        cards: [card({ usedOfLimit: pesos(46_000), limit: pesos(45_000) })],
      }),
      DEFAULT_ALERT_THRESHOLDS,
    );
    expect(alerts.map((alert) => [alert.ruleId, alert.severity])).toEqual([
      ['card-near-limit', 'danger'],
      ['small-spend-cap', 'warning'],
    ]);
  });

  it('MSI arriba del 20 %, demasiadas suscripciones y pago próximo', () => {
    const streaming = (merchant: string) => ({
      merchant,
      kind: 'streaming',
      monthlyCost: pesos(199),
    });
    expect(
      ruleIds(
        snapshot({
          monthlyInstallments: pesos(5_000),
          subscriptions: ['Netflix', 'Disney+', 'Max', 'Prime Video'].map(streaming),
          cards: [card({ daysToPayment: 2, paymentDue: pesos(4_300) })],
        }),
      ),
    ).toEqual(['installments-vs-income', 'card-payment-due', 'too-many-subscriptions']);
  });

  it('la clave de cada aviso evita repetirlo en el mismo periodo', () => {
    const [alert] = evaluateAlerts(
      snapshot({ smallSpendTotal: pesos(1_000) }),
      DEFAULT_ALERT_THRESHOLDS,
    );
    expect(alert?.dedupeKey).toBe('small-spend-cap:2026-11-B');
  });

  it('avisa cuando un concepto del presupuesto se acaba', () => {
    const alerts = evaluateAlerts(
      snapshot({
        budgets: [
          { concept: 'fun', label: 'Diversión', budget: pesos(1_000), spent: pesos(1_150) },
          { concept: 'fixed', label: 'Fijos', budget: pesos(5_000), spent: pesos(3_000) },
        ],
      }),
      DEFAULT_ALERT_THRESHOLDS,
    );
    expect(alerts.map((alert) => alert.title)).toEqual(['Se acabó lo de Diversión']);
    expect(alerts[0]?.body).toBe('Llevan $1,150 de $1,000 en esta quincena.');
  });
});
