import { Money } from '../money/money';

/** Deuda con costo: tarjeta, préstamo personal. La tasa es anual en porcentaje (ej. 65 para 65 %). */
export interface Debt {
  readonly id: string;
  readonly name: string;
  readonly balance: Money;
  readonly annualRatePercent: number;
}

export interface AguinaldoInput {
  readonly amount: Money;
  readonly debts: readonly Debt[];
  /** Lo que llega en enero sí o sí: predial, seguros, inscripciones (la «cuesta de enero»). */
  readonly januaryCosts: Money;
  /** Cuánto falta para el fondo de emergencia. */
  readonly emergencyGap: Money;
}

export type AguinaldoPlanId = 'balanced' | 'debt-free' | 'save-more';

export interface AguinaldoLine {
  readonly label: string;
  readonly amount: Money;
}

export interface AguinaldoPlan {
  readonly id: AguinaldoPlanId;
  readonly title: string;
  readonly lines: readonly AguinaldoLine[];
}

const capped = (wanted: Money, available: Money): Money =>
  wanted.compareTo(available) > 0 ? available : wanted;

/** Avalancha: primero la deuda con la tasa más alta (la que más cuesta). */
export const avalancheOrder = (debts: readonly Debt[]): Debt[] =>
  [...debts]
    .filter((debt) => !debt.balance.isZero())
    .sort((a, b) => b.annualRatePercent - a.annualRatePercent);

const payDebts = (
  debts: readonly Debt[],
  budget: Money,
): { lines: AguinaldoLine[]; left: Money } => {
  let left = budget;
  const lines: AguinaldoLine[] = [];
  for (const debt of avalancheOrder(debts)) {
    if (left.isZero()) break;
    const payment = capped(debt.balance, left);
    lines.push({ label: `Pagar ${debt.name}`, amount: payment });
    left = left.subtract(payment);
  }
  return { lines, left };
};

/** Reparte el resto en porcentajes y deja los centavos en la última línea. */
const share = (amount: Money, parts: ReadonlyArray<[string, number]>): AguinaldoLine[] => {
  const allocated = amount.allocate(parts.map(([, weight]) => weight));
  if (!allocated.ok) return [];
  return parts.map(([label], index) => ({ label, amount: allocated.value[index] ?? Money.zero() }));
};

const cleanLines = (lines: readonly AguinaldoLine[]): AguinaldoLine[] =>
  lines.filter((line) => !line.amount.isZero());

/**
 * Tres planes para el aguinaldo: equilibrado, salir de deudas (avalancha) y ahorrar más.
 * Todos cubren primero la cuesta de enero, porque llega sí o sí.
 */
export const planAguinaldo = (input: AguinaldoInput): AguinaldoPlan[] => {
  const january = capped(input.januaryCosts, input.amount);
  const afterJanuary = input.amount.subtract(january);
  const januaryLine = { label: 'Cuesta de enero', amount: january };

  const balancedDebts = payDebts(input.debts, afterJanuary.multiply(0.4));
  const balancedRest = afterJanuary.subtract(
    balancedDebts.lines.reduce((sum, line) => sum.add(line.amount), Money.zero()),
  );
  const balanced = [
    januaryLine,
    ...balancedDebts.lines,
    ...share(balancedRest, [
      ['Fondo de emergencia', 5],
      ['Metas', 3],
      ['Para disfrutar sin culpa', 2],
    ]),
  ];

  const debtFree = payDebts(input.debts, afterJanuary);
  const debtFreePlan = [
    januaryLine,
    ...debtFree.lines,
    ...share(debtFree.left, [
      ['Fondo de emergencia', 7],
      ['Para disfrutar sin culpa', 3],
    ]),
  ];

  const emergency = capped(input.emergencyGap, afterJanuary);
  const saveMore = [
    januaryLine,
    { label: 'Fondo de emergencia', amount: emergency },
    ...share(afterJanuary.subtract(emergency), [
      ['Inversión a largo plazo', 8],
      ['Para disfrutar sin culpa', 2],
    ]),
  ];

  return [
    { id: 'balanced', title: 'Equilibrado', lines: cleanLines(balanced) },
    { id: 'debt-free', title: 'Salir de deudas', lines: cleanLines(debtFreePlan) },
    { id: 'save-more', title: 'Ahorrar más', lines: cleanLines(saveMore) },
  ];
};
