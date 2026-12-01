import { describe, expect, it } from 'vitest';
import { CalendarDate } from '../calendar/calendar-date';
import { Money } from '../money/money';
import {
  chooseDailyTip,
  type FinancialProfile,
  generateInsights,
  type TipHistoryEntry,
} from './advisor';
import {
  emergencyFundMonths,
  freedomNumber,
  hoursOfLife,
  savingsRatePercent,
  yearsToFreedom,
} from './financial-health';
import { LESSONS } from './lessons';
import {
  categoryChanges,
  findWeekdayPeak,
  projectPeriodSpending,
  type SpendingEvent,
} from './spending-patterns';

const pesos = (value: number) => {
  const money = Money.fromPesos(value);
  if (!money.ok) throw new Error('monto');
  return money.value;
};
const day = (iso: string) => CalendarDate.parse(iso);

describe('salud financiera', () => {
  it('tasa de ahorro, colchón, número de libertad y horas de vida', () => {
    expect(savingsRatePercent([{ income: pesos(40_000), expenses: pesos(34_000) }])).toBe(15);
    expect(emergencyFundMonths(pesos(30_000), pesos(20_000))).toBe(1.5);
    expect(freedomNumber(pesos(30_000)).cents).toBe(900_000_000);
    expect(hoursOfLife(pesos(1_730), pesos(34_600))).toBe(8.7);
  });

  it('ahorrar más acerca la libertad financiera', () => {
    const base = { invested: pesos(100_000), monthlyExpenses: pesos(30_000) };
    const slow = yearsToFreedom({ ...base, monthlySavings: pesos(5_000) });
    const fast = yearsToFreedom({ ...base, monthlySavings: pesos(12_000) });
    expect(slow.target.cents).toBe(900_000_000);
    expect(slow.years).toBeGreaterThan(fast.years ?? 0);
    expect(yearsToFreedom({ ...base, monthlySavings: Money.zero() }).years).toBeNull();
  });
});

describe('patrones aprendidos de sus movimientos', () => {
  const event = (iso: string, amount: number): SpendingEvent => ({
    amount: pesos(amount),
    day: day(iso),
    categoryId: 'food',
    merchant: 'x',
  });

  it('detecta que los viernes gastan más', () => {
    const events: SpendingEvent[] = [];
    for (let week = 0; week < 4; week += 1) {
      const monday = day('2026-11-02').addDays(week * 7);
      for (let offset = 0; offset < 7; offset += 1)
        events.push(event(monday.addDays(offset).toISO(), offset === 4 ? 900 : 100));
    }
    const peak = findWeekdayPeak(events);
    expect(peak?.weekday).toBe(5);
    expect(peak?.ratio).toBe(4.2);
    expect(peak?.averageOnPeak.cents).toBe(90_000);
  });

  it('sin suficiente historia no inventa patrones', () => {
    expect(findWeekdayPeak([event('2026-11-06', 900)])).toBeNull();
  });

  it('compara categorías contra lo usual y proyecta el cierre del periodo', () => {
    const changes = categoryChanges(
      [event('2026-12-02', 3_000)],
      [[event('2026-11-02', 1_000)], [event('2026-10-02', 1_400)]],
    );
    expect(changes[0]).toMatchObject({ categoryId: 'food', changePercent: 150 });
    expect(projectPeriodSpending(pesos(5_000), 5, 15).cents).toBe(1_500_000);
  });
});

const profile = (overrides: Partial<FinancialProfile> = {}): FinancialProfile => ({
  periodKey: '2026-11-30',
  monthlyIncome: pesos(40_000),
  available: pesos(8_000),
  projectedPeriodSpending: pesos(15_000),
  periodIncome: pesos(20_000),
  savingsRatePercent: 25,
  emergencyMonths: 4,
  smallSpendMonth: Money.zero(),
  smallSpendHours: null,
  subscriptionsMonthly: Money.zero(),
  weekdayPeak: null,
  categoryJumps: [],
  maxCreditUsagePercent: 10,
  hasCostlyDebt: false,
  freedom: null,
  commitments: [],
  ...overrides,
});

describe('hallazgos del consejero', () => {
  it('una pareja sana no recibe regaños', () => {
    expect(generateInsights(profile())).toEqual([]);
  });

  it('prioriza lo urgente y explica con sus números', () => {
    const insights = generateInsights(
      profile({
        projectedPeriodSpending: pesos(24_000),
        emergencyMonths: 1.2,
        smallSpendMonth: pesos(2_100),
        smallSpendHours: 9.1,
      }),
    );
    expect(insights.map((insight) => insight.topic)).toEqual([
      'conscious-spending',
      'emergency-fund',
      'small-spend',
    ]);
    expect(insights[0]?.body).toBe('Van camino a gastar $24,000 con un ingreso de $20,000.');
    expect(insights[2]?.title).toBe('Los gastos hormiga del mes = 9.1 horas de trabajo');
  });

  it('reconoce cuando un compromiso está funcionando', () => {
    const [insight] = generateInsights(
      profile({
        commitments: [
          {
            tipId: 'lesson:small-spend-latte',
            topic: 'small-spend',
            label: 'bajar gastos hormiga',
            baseline: 2_000,
            current: 1_400,
            lowerIsBetter: true,
          },
        ],
      }),
    );
    expect(insight?.title).toBe('¡Está funcionando!');
    expect(insight?.body).toContain('bajó 30 %');
  });
});

describe('consejo del día', () => {
  const today = day('2026-12-08');

  it('cada lección cita su libro y trae una acción concreta', () => {
    for (const lesson of LESSONS) {
      expect(lesson.source.length).toBeGreaterThan(5);
      expect(lesson.action.length).toBeGreaterThan(10);
    }
    expect(new Set(LESSONS.map((lesson) => lesson.id)).size).toBe(LESSONS.length);
  });

  it('lo urgente de sus datos va primero', () => {
    const insights = generateInsights(profile({ projectedPeriodSpending: pesos(30_000) }));
    expect(chooseDailyTip({ insights, history: [], today }).tipId).toBe('insight:pace:2026-11-30');
  });

  it('es el mismo todo el día y no repite lo visto en las últimas 3 semanas', () => {
    const first = chooseDailyTip({ insights: [], history: [], today });
    expect(chooseDailyTip({ insights: [], history: [], today }).tipId).toBe(first.tipId);
    const seen: TipHistoryEntry = {
      tipId: first.tipId,
      topic: first.topic,
      date: today.addDays(-1),
      feedback: null,
    };
    expect(chooseDailyTip({ insights: [], history: [seen], today }).tipId).not.toBe(first.tipId);
  });

  it('aprende de las respuestas: «no aplica» aleja el tema y «me sirvió» lo acerca', () => {
    const history = (
      topic: TipHistoryEntry['topic'],
      feedback: TipHistoryEntry['feedback'],
    ): TipHistoryEntry[] =>
      LESSONS.filter((lesson) => lesson.topic === topic)
        .slice(0, 1)
        .map((lesson) => ({
          tipId: `lesson:${lesson.id}`,
          topic,
          date: today.addDays(-30),
          feedback,
        }));
    const learned = [
      ...history('investing', 'helpful'),
      ...history('investing', 'will-try'),
      ...history('debt', 'not-relevant'),
    ];
    const picks = Array.from({ length: 10 }, (_, index) =>
      chooseDailyTip({ insights: [], history: learned, today: today.addDays(index) }),
    );
    expect(picks.filter((tip) => tip.topic === 'investing').length).toBeGreaterThanOrEqual(5);
    expect(picks.some((tip) => tip.topic === 'debt')).toBe(false);
  });
});
