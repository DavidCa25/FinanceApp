import { Money } from '../money/money';

const PERCENT = 100;
const MONTHS_PER_YEAR = 12;
/** Regla del 4 %: con 25 veces el gasto anual invertido, los rendimientos cubren la vida. */
export const FREEDOM_MULTIPLE = 25;
/** Rendimiento real (después de inflación) conservador para proyectar. */
export const DEFAULT_REAL_RETURN = 0.05;
const MAX_YEARS = 80;
/** Horas de trabajo al mes (40 h × 4.33 semanas). */
const WORK_HOURS_PER_MONTH = 173;

export interface MonthlyFlow {
  readonly income: Money;
  readonly expenses: Money;
}

/** Tasa de ahorro: qué parte de lo que entra no se gasta. El número que más predice la libertad financiera. */
export const savingsRatePercent = (flows: readonly MonthlyFlow[]): number | null => {
  const income = flows.reduce((sum, flow) => sum + flow.income.cents, 0);
  if (income <= 0) return null;
  const expenses = flows.reduce((sum, flow) => sum + flow.expenses.cents, 0);
  return Math.round(((income - expenses) / income) * PERCENT);
};

/** Meses que aguantarían sin ingresos con lo que tienen disponible. */
export const emergencyFundMonths = (
  liquidSavings: Money,
  monthlyEssentials: Money,
): number | null =>
  monthlyEssentials.cents > 0
    ? Math.round((liquidSavings.cents / monthlyEssentials.cents) * 10) / 10
    : null;

/** Número de libertad financiera: 25 × gasto anual. */
export const freedomNumber = (monthlyExpenses: Money): Money =>
  monthlyExpenses.multiply(MONTHS_PER_YEAR * FREEDOM_MULTIPLE);

export interface FreedomProjection {
  readonly target: Money;
  /** Años para llegar ahorrando lo de hoy; nulo si no ahorran o pasa de 80 años. */
  readonly years: number | null;
}

/** Proyección año con año: lo invertido crece y cada año se suma lo ahorrado. */
export const yearsToFreedom = (input: {
  readonly invested: Money;
  readonly monthlySavings: Money;
  readonly monthlyExpenses: Money;
  readonly realReturn?: number;
}): FreedomProjection => {
  const target = freedomNumber(input.monthlyExpenses);
  const rate = input.realReturn ?? DEFAULT_REAL_RETURN;
  const yearly = input.monthlySavings.cents * MONTHS_PER_YEAR;
  let balance = input.invested.cents;
  if (target.cents <= 0) return { target, years: null };
  if (balance >= target.cents) return { target, years: 0 };
  if (yearly <= 0) return { target, years: null };
  for (let year = 1; year <= MAX_YEARS; year += 1) {
    balance = balance * (1 + rate) + yearly;
    if (balance >= target.cents) return { target, years: year };
  }
  return { target, years: null };
};

/** «Tu dinero o tu vida»: cuántas horas de trabajo cuesta un gasto. */
export const hoursOfLife = (amount: Money, monthlyIncome: Money): number | null =>
  monthlyIncome.cents > 0
    ? Math.round((amount.cents / (monthlyIncome.cents / WORK_HOURS_PER_MONTH)) * 10) / 10
    : null;

export const percentOf = (part: Money, whole: Money): number | null =>
  whole.cents > 0 ? Math.round((part.cents / whole.cents) * PERCENT) : null;

export const sumMoney = (amounts: readonly Money[]): Money =>
  amounts.reduce((total, amount) => total.add(amount), Money.zero());
