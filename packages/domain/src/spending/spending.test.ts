import { describe, expect, it } from 'vitest';
import { CalendarDate } from '../calendar/calendar-date';
import { Money } from '../money/money';
import {
  installmentStatus,
  monthlyInstallmentCommitment,
  simulateInstallment,
} from './installments';
import { detectRecurringCharges, monthlyRecurringCost, subscriptionKind } from './recurring';
import { summarizeSmallSpend } from './small-spend';

const pesos = (value: number) => {
  const money = Money.fromPesos(value);
  if (!money.ok) throw new Error('monto inválido');
  return money.value;
};
const date = (iso: string) => CalendarDate.parse(iso);

describe('summarizeSmallSpend', () => {
  it('suma solo compras chicas de categorías hormiga y avisa al pasar el tope', () => {
    const summary = summarizeSmallSpend([
      ...Array.from({ length: 12 }, () => ({
        amount: pesos(75),
        categoryId: 'small-spend' as const,
      })),
      { amount: pesos(900), categoryId: 'food' },
      { amount: pesos(40), categoryId: 'transport' },
    ]);
    expect(summary.count).toBe(12);
    expect(summary.total.cents).toBe(90_000);
    expect(summary.overCap).toBe(true);
    expect(summary.capPercent).toBe(113);
  });
});

describe('detectRecurringCharges', () => {
  it('detecta una suscripción mensual aunque cambie un poco el monto', () => {
    const [netflix] = detectRecurringCharges([
      { merchant: 'NETFLIX.COM 1234', amount: pesos(299), date: date('2026-09-05') },
      { merchant: 'Netflix.com 5678', amount: pesos(299), date: date('2026-10-05') },
      { merchant: 'NETFLIX.COM', amount: pesos(309), date: date('2026-11-04') },
      { merchant: 'OXXO', amount: pesos(45), date: date('2026-11-01') },
    ]);
    expect(netflix).toMatchObject({
      cadence: 'monthly',
      occurrences: 3,
      merchantKey: 'netflix com',
    });
    expect(netflix?.nextExpected.toISO()).toBe('2026-12-04');
  });

  it('detecta gastos anuales y los prorratea al mes', () => {
    const charges = detectRecurringCharges([
      { merchant: 'Amazon Prime', amount: pesos(1188), date: date('2025-03-10') },
      { merchant: 'Amazon Prime', amount: pesos(1188), date: date('2026-03-10') },
    ]);
    expect(charges[0]?.cadence).toBe('yearly');
    expect(monthlyRecurringCost(charges).cents).toBe(9_900);
  });

  it('compras sueltas no son suscripción', () => {
    expect(
      detectRecurringCharges([
        { merchant: 'Liverpool', amount: pesos(1500), date: date('2026-10-01') },
        { merchant: 'Liverpool', amount: pesos(300), date: date('2026-11-01') },
      ]),
    ).toEqual([]);
  });
});

describe('meses sin intereses', () => {
  const tv = {
    id: 'tv',
    description: 'Pantalla',
    total: pesos(12_000),
    months: 12,
    firstPayment: date('2026-06-15'),
  };

  it('calcula pagado, restante y pago mensual', () => {
    const status = installmentStatus(tv, date('2026-11-30'));
    expect(status.monthlyPayment.cents).toBe(100_000);
    expect(status.paidMonths).toBe(6);
    expect(status.remaining.cents).toBe(600_000);
  });

  it('suma solo planes activos y simula una compra nueva', () => {
    const finished = { ...tv, id: 'old', firstPayment: date('2025-01-01') };
    expect(monthlyInstallmentCommitment([tv, finished], date('2026-11-30')).cents).toBe(100_000);
    expect(simulateInstallment([tv], pesos(6_000), 6, date('2026-11-30')).cents).toBe(200_000);
  });
});

describe('subscriptionKind', () => {
  it('agrupa por tipo', () => {
    expect(subscriptionKind('NETFLIX.COM')).toBe('streaming');
    expect(subscriptionKind('Spotify P0A1B2')).toBe('music');
    expect(subscriptionKind('PAYU *GOOGLE CLOUD')).toBe('software');
    expect(subscriptionKind('Panadería')).toBe('other');
  });
});
