import type { CalendarDate, Weekday } from '../calendar/calendar-date';
import { formatPesos } from '../money/format-pesos';
import type { Money } from '../money/money';
import { LESSONS, type Lesson, type LessonTopic } from './lessons';

const WEEKDAY_NAME: Readonly<Record<Weekday, string>> = {
  0: 'domingos',
  1: 'lunes',
  2: 'martes',
  3: 'miércoles',
  4: 'jueves',
  5: 'viernes',
  6: 'sábados',
};

/** Compromiso que el usuario aceptó («Lo voy a intentar») y cómo iba ese número entonces. */
export interface Commitment {
  readonly tipId: string;
  readonly topic: LessonTopic;
  readonly label: string;
  readonly baseline: number;
  readonly current: number;
  /** Para gastos, bajar es mejorar; para ahorro, subir. */
  readonly lowerIsBetter: boolean;
}

/** Lo que el consejero sabe de ustedes, calculado de sus movimientos reales. */
export interface FinancialProfile {
  readonly periodKey: string;
  readonly monthlyIncome: Money;
  readonly available: Money;
  readonly projectedPeriodSpending: Money;
  readonly periodIncome: Money;
  readonly savingsRatePercent: number | null;
  readonly emergencyMonths: number | null;
  readonly smallSpendMonth: Money;
  readonly smallSpendHours: number | null;
  readonly subscriptionsMonthly: Money;
  readonly weekdayPeak: {
    readonly weekday: Weekday;
    readonly ratio: number;
    readonly averageOnPeak: Money;
  } | null;
  readonly categoryJumps: ReadonlyArray<{
    readonly name: string;
    readonly changePercent: number;
    readonly current: Money;
  }>;
  readonly maxCreditUsagePercent: number | null;
  readonly hasCostlyDebt: boolean;
  readonly freedom: {
    readonly target: Money;
    readonly years: number | null;
    /** Años si ahorraran 5 puntos más. */
    readonly yearsWithMoreSavings: number | null;
  } | null;
  readonly commitments: readonly Commitment[];
}

/** Hallazgo concreto sobre sus números, con una acción. */
export interface Insight {
  /** Estable dentro del periodo, para no repetir el mismo hallazgo. */
  readonly id: string;
  readonly topic: LessonTopic;
  readonly title: string;
  readonly body: string;
  readonly action: string;
  /** 0–100: qué tan importante es hoy. */
  readonly priority: number;
}

const PRIORITY = { urgent: 90, high: 75, medium: 55, low: 35, progress: 80 } as const;
const HEALTHY_SAVINGS_RATE = 20;
const MIN_EMERGENCY_MONTHS = 3;
const HIGH_CREDIT_USAGE = 30;
const SMALL_SPEND_NOTABLE_HOURS = 8;
const MEANINGFUL_YEARS_SAVED = 2;
const IMPROVEMENT_THRESHOLD_PERCENT = 10;
const PERCENT = 100;

const commitmentInsight = (commitment: Commitment, periodKey: string): Insight | null => {
  if (commitment.baseline <= 0) return null;
  const change = Math.round(
    ((commitment.current - commitment.baseline) / commitment.baseline) * PERCENT,
  );
  const improved = commitment.lowerIsBetter
    ? change <= -IMPROVEMENT_THRESHOLD_PERCENT
    : change >= IMPROVEMENT_THRESHOLD_PERCENT;
  if (!improved) return null;
  return {
    id: `progress:${commitment.tipId}:${periodKey}`,
    topic: commitment.topic,
    title: '¡Está funcionando!',
    body: `Desde que se propusieron «${commitment.label}», ese número ${commitment.lowerIsBetter ? 'bajó' : 'subió'} ${Math.abs(change)} %.`,
    action: 'Sigan así una quincena más para que se vuelva costumbre.',
    priority: PRIORITY.progress,
  };
};

/** Hallazgos a partir de sus datos. Solo se dicen cosas que los números respaldan. */
export const generateInsights = (profile: FinancialProfile): Insight[] => {
  const insights: Insight[] = [];
  const period = profile.periodKey;

  for (const commitment of profile.commitments) {
    const progress = commitmentInsight(commitment, period);
    if (progress) insights.push(progress);
  }

  if (
    profile.periodIncome.cents > 0 &&
    profile.projectedPeriodSpending.compareTo(profile.periodIncome) > 0
  ) {
    insights.push({
      id: `pace:${period}`,
      topic: 'conscious-spending',
      title: 'A este ritmo no alcanza la quincena',
      body: `Van camino a gastar ${formatPesos(profile.projectedPeriodSpending)} con un ingreso de ${formatPesos(profile.periodIncome)}.`,
      action: 'Pongan pausa a los gastos no esenciales hasta el próximo día de pago.',
      priority: PRIORITY.urgent,
    });
  }

  if (profile.maxCreditUsagePercent !== null && profile.maxCreditUsagePercent > HIGH_CREDIT_USAGE) {
    insights.push({
      id: `credit:${period}`,
      topic: 'credit',
      title: `Una tarjeta va al ${profile.maxCreditUsagePercent} % de su límite`,
      body: 'Arriba del 30 % afecta su historial y suele indicar que el gasto se adelantó al ingreso.',
      action: 'Paguen esa tarjeta antes del corte y úsenla menos esta quincena.',
      priority: PRIORITY.high,
    });
  }

  if (profile.emergencyMonths !== null && profile.emergencyMonths < MIN_EMERGENCY_MONTHS) {
    insights.push({
      id: `emergency:${period}`,
      topic: 'emergency-fund',
      title: `Su colchón cubre ${profile.emergencyMonths} meses`,
      body: 'Con menos de 3 meses, un imprevisto termina en deuda.',
      action: 'Creen una meta «Fondo de emergencia» y apártenle algo cada día de pago.',
      priority: PRIORITY.high,
    });
  }

  if (profile.smallSpendHours !== null && profile.smallSpendHours >= SMALL_SPEND_NOTABLE_HOURS) {
    insights.push({
      id: `small-spend:${period}`,
      topic: 'small-spend',
      title: `Los gastos hormiga del mes = ${profile.smallSpendHours} horas de trabajo`,
      body: `Llevan ${formatPesos(profile.smallSpendMonth)} en compras pequeñas este mes.`,
      action: 'Escojan uno de esos gastos y bájenlo a la mitad esta semana.',
      priority: PRIORITY.medium,
    });
  }

  if (profile.weekdayPeak) {
    const day = WEEKDAY_NAME[profile.weekdayPeak.weekday];
    insights.push({
      id: `weekday:${profile.weekdayPeak.weekday}:${period}`,
      topic: 'conscious-spending',
      title: `Los ${day} gastan ${profile.weekdayPeak.ratio} veces más`,
      body: `Un ${day.replace(/s$/, '')} típico se les van ${formatPesos(profile.weekdayPeak.averageOnPeak)}.`,
      action: `Planeen el próximo ${day.replace(/s$/, '')} con un monto fijo antes de salir.`,
      priority: PRIORITY.medium,
    });
  }

  for (const jump of profile.categoryJumps.slice(0, 1)) {
    if (jump.changePercent <= 0) continue;
    insights.push({
      id: `category:${jump.name}:${period}`,
      topic: 'conscious-spending',
      title: `${jump.name} subió ${jump.changePercent} %`,
      body: `Esta quincena llevan ${formatPesos(jump.current)}, más de lo que suelen gastar ahí.`,
      action: '¿Fue algo planeado? Si no, ajusten el presupuesto o frénenlo aquí.',
      priority: PRIORITY.medium,
    });
  }

  if (profile.savingsRatePercent !== null && profile.savingsRatePercent < HEALTHY_SAVINGS_RATE) {
    insights.push({
      id: `savings-rate:${period}`,
      topic: 'pay-yourself-first',
      title: `Su tasa de ahorro es ${profile.savingsRatePercent} %`,
      body: 'Ahorrar 20 % o más es lo que hace crecer el patrimonio de forma notoria.',
      action: 'Aparten el ahorro el mismo día de pago, antes de gastar.',
      priority: PRIORITY.medium,
    });
  }

  const freedom = profile.freedom;
  if (
    freedom?.years !== null &&
    freedom?.years !== undefined &&
    freedom.yearsWithMoreSavings !== null
  ) {
    const saved = freedom.years - freedom.yearsWithMoreSavings;
    if (saved >= MEANINGFUL_YEARS_SAVED) {
      insights.push({
        id: `freedom:${period}`,
        topic: 'freedom',
        title: `Libertad financiera en ${freedom.years} años`,
        body: `Su número es ${formatPesos(freedom.target)}. Ahorrando 5 puntos más llegarían ${saved} años antes.`,
        action: 'Suban el ahorro automático un poco este mes.',
        priority: PRIORITY.low,
      });
    }
  }

  if (profile.subscriptionsMonthly.cents > 0) {
    insights.push({
      id: `subscriptions:${period}`,
      topic: 'subscriptions',
      title: `Suscripciones: ${formatPesos(profile.subscriptionsMonthly.multiply(12))} al año`,
      body: `Al mes son ${formatPesos(profile.subscriptionsMonthly)} que se cobran solos.`,
      action: 'Cancelen la que menos usaron el mes pasado.',
      priority: PRIORITY.low,
    });
  }

  return insights.sort((a, b) => b.priority - a.priority);
};

// ----------------------------------------------------------------- Consejo del día

export type TipFeedback = 'helpful' | 'will-try' | 'already-do' | 'not-relevant';

export interface TipHistoryEntry {
  readonly tipId: string;
  readonly topic: LessonTopic;
  readonly date: CalendarDate;
  readonly feedback: TipFeedback | null;
}

export interface DailyTip {
  readonly tipId: string;
  readonly kind: 'insight' | 'lesson';
  readonly topic: LessonTopic;
  readonly title: string;
  readonly body: string;
  readonly action: string;
  readonly source: string | null;
}

const NO_REPEAT_DAYS = 21;
/** Cuánto pesa la respuesta a un consejo sobre los siguientes del mismo tema. */
const FEEDBACK_WEIGHT: Readonly<Record<TipFeedback, number>> = {
  helpful: 15,
  'will-try': 20,
  'already-do': -25,
  'not-relevant': -45,
};
const LESSON_BASE_PRIORITY = 40;
/** Alterna teoría y práctica: un día lección, otro día hallazgo. */
const ALTERNATION_BONUS = 10;
/** Las lecciones de un tema donde sus datos muestran un problema suben en la lista. */
const RELEVANT_TOPIC_BOOST = 25;
const HASH_MODULO = 1000;
const HASH_WEIGHT = 0.001;

/** Desempate estable por fecha (mismo consejo todo el día, distinto otro día). */
const dailyJitter = (id: string, date: CalendarDate): number => {
  let hash = 0;
  for (const char of `${date.toISO()}:${id}`) hash = (hash * 31 + char.charCodeAt(0)) % HASH_MODULO;
  return hash * HASH_WEIGHT;
};

const topicAffinity = (history: readonly TipHistoryEntry[]): Map<LessonTopic, number> => {
  const affinity = new Map<LessonTopic, number>();
  for (const entry of history) {
    if (!entry.feedback) continue;
    affinity.set(entry.topic, (affinity.get(entry.topic) ?? 0) + FEEDBACK_WEIGHT[entry.feedback]);
  }
  return affinity;
};

const lessonTip = (lesson: Lesson): DailyTip => ({
  tipId: `lesson:${lesson.id}`,
  kind: 'lesson',
  topic: lesson.topic,
  title: lesson.title,
  body: `${lesson.idea} ${lesson.why}`,
  action: lesson.action,
  source: lesson.source,
});

const insightTip = (insight: Insight): DailyTip => ({
  tipId: `insight:${insight.id}`,
  kind: 'insight',
  topic: insight.topic,
  title: insight.title,
  body: insight.body,
  action: insight.action,
  source: null,
});

/**
 * Elige el consejo del día: mezcla hallazgos de sus datos y lecciones de libros, evita repetir,
 * sube los temas que les han servido y baja los que marcaron como «no aplica» o «ya lo hago».
 * Si ayer fue una lección, hoy se prefiere un hallazgo (y al revés) para alternar teoría y práctica.
 */
export const chooseDailyTip = (input: {
  readonly insights: readonly Insight[];
  readonly history: readonly TipHistoryEntry[];
  readonly today: CalendarDate;
  readonly lessons?: readonly Lesson[];
}): DailyTip => {
  const lessons = input.lessons ?? LESSONS;
  const recent = new Set(
    input.history
      .filter((entry) => entry.date.daysUntil(input.today) < NO_REPEAT_DAYS)
      .map((entry) => entry.tipId),
  );
  const mastered = new Set(
    input.history.filter((entry) => entry.feedback === 'already-do').map((entry) => entry.tipId),
  );
  const affinity = topicAffinity(input.history);
  const troubledTopics = new Set(input.insights.map((insight) => insight.topic));
  const yesterday = [...input.history].sort((a, b) => b.date.compareTo(a.date))[0];
  const preferInsight = yesterday?.tipId.startsWith('lesson:') ?? false;

  const candidates = [
    ...input.insights.map((insight) => ({
      tip: insightTip(insight),
      score: insight.priority + (preferInsight ? ALTERNATION_BONUS : 0),
    })),
    ...lessons.map((lesson) => ({
      tip: lessonTip(lesson),
      score:
        LESSON_BASE_PRIORITY +
        (troubledTopics.has(lesson.topic) ? RELEVANT_TOPIC_BOOST : 0) +
        (preferInsight ? 0 : ALTERNATION_BONUS),
    })),
  ]
    .filter(({ tip }) => !recent.has(tip.tipId) && !mastered.has(tip.tipId))
    .map(({ tip, score }) => ({
      tip,
      score: score + (affinity.get(tip.topic) ?? 0) + dailyJitter(tip.tipId, input.today),
    }))
    .sort((a, b) => b.score - a.score);

  const best = candidates[0]?.tip;
  if (best) return best;
  // Ya vieron todo hace poco: se repite la lección más antigua.
  const fallback = lessons[input.history.length % lessons.length] ?? LESSONS[0];
  if (!fallback) throw new Error('El catálogo de lecciones está vacío.');
  return lessonTip(fallback);
};
