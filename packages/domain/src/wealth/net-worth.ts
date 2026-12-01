import { Money } from '../money/money';

export interface NetWorthInput {
  /** Saldos de débito, efectivo y ahorro. */
  readonly cash: readonly Money[];
  readonly investments: readonly Money[];
  /** Lo que les deben menos lo que deben a terceros (ver `netLoans`). */
  readonly loansNet: Money;
  /** Deuda de tarjetas de crédito. */
  readonly creditDebt: readonly Money[];
  /** Lo que falta por pagar de meses sin intereses. */
  readonly installmentsRemaining: Money;
}

export interface NetWorth {
  readonly assets: Money;
  readonly liabilities: Money;
  readonly netWorth: Money;
}

const sum = (amounts: readonly Money[]): Money =>
  amounts.reduce((total, amount) => total.add(amount), Money.zero());

/** Patrimonio neto: lo que tienen menos lo que deben. */
export const computeNetWorth = (input: NetWorthInput): NetWorth => {
  const loansAsset = input.loansNet.isNegative() ? Money.zero() : input.loansNet;
  const loansDebt = input.loansNet.isNegative()
    ? Money.zero().subtract(input.loansNet)
    : Money.zero();
  const assets = sum([...input.cash, ...input.investments, loansAsset]);
  const liabilities = sum([...input.creditDebt, input.installmentsRemaining, loansDebt]);
  return { assets, liabilities, netWorth: assets.subtract(liabilities) };
};
