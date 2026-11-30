import { type DomainError, domainError } from '../shared/domain-error';
import { err, ok, type Result } from '../shared/result';

export type Currency = 'MXN';

const CENTS_PER_UNIT = 100;
const DEFAULT_CURRENCY: Currency = 'MXN';

export type MoneyError = DomainError<'MONEY_NOT_SAFE_INTEGER' | 'MONEY_INVALID_WEIGHTS'>;

/**
 * Value object de dinero. Se guarda en centavos enteros para evitar errores de redondeo.
 * Inmutable: cada operación devuelve una instancia nueva.
 */
export class Money {
  private constructor(
    readonly cents: number,
    readonly currency: Currency,
  ) {}

  static fromCents(
    cents: number,
    currency: Currency = DEFAULT_CURRENCY,
  ): Result<Money, MoneyError> {
    if (!Number.isSafeInteger(cents)) {
      return err(domainError('MONEY_NOT_SAFE_INTEGER', `Monto inválido en centavos: ${cents}`));
    }
    return ok(new Money(cents, currency));
  }

  /** Convierte pesos (con decimales) a centavos redondeando al centavo más cercano. */
  static fromPesos(
    pesos: number,
    currency: Currency = DEFAULT_CURRENCY,
  ): Result<Money, MoneyError> {
    const cents = Math.round(Number.parseFloat((pesos * CENTS_PER_UNIT).toFixed(4)));
    return Money.fromCents(cents, currency);
  }

  static zero(currency: Currency = DEFAULT_CURRENCY): Money {
    return new Money(0, currency);
  }

  add(other: Money): Money {
    return new Money(this.cents + other.cents, this.currency);
  }

  subtract(other: Money): Money {
    return new Money(this.cents - other.cents, this.currency);
  }

  /** Multiplica por un factor y redondea al centavo. */
  multiply(factor: number): Money {
    return new Money(Math.round(this.cents * factor), this.currency);
  }

  /**
   * Reparte el monto según pesos relativos sin perder centavos
   * (método del residuo mayor). Ej. 100.01 en 60/40 → 60.01 y 40.00.
   */
  allocate(weights: readonly number[]): Result<Money[], MoneyError> {
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    if (weights.length === 0 || total <= 0 || weights.some((weight) => weight < 0)) {
      return err(
        domainError('MONEY_INVALID_WEIGHTS', 'Los pesos del reparto deben ser positivos.'),
      );
    }

    const exactShares = weights.map((weight) => (this.cents * weight) / total);
    const flooredShares = exactShares.map((share) => Math.floor(share));
    const remainder = this.cents - flooredShares.reduce((sum, share) => sum + share, 0);

    const byLargestFraction = exactShares
      .map((share, index) => ({ index, fraction: share - Math.floor(share) }))
      .sort((a, b) => b.fraction - a.fraction);

    const result = [...flooredShares];
    for (let i = 0; i < remainder; i++) {
      const target = byLargestFraction[i % byLargestFraction.length];
      if (target) result[target.index] = (result[target.index] ?? 0) + 1;
    }
    return ok(result.map((cents) => new Money(cents, this.currency)));
  }

  isZero(): boolean {
    return this.cents === 0;
  }

  isNegative(): boolean {
    return this.cents < 0;
  }

  compareTo(other: Money): number {
    return this.cents - other.cents;
  }

  equals(other: Money): boolean {
    return this.cents === other.cents && this.currency === other.currency;
  }

  toPesos(): number {
    return this.cents / CENTS_PER_UNIT;
  }
}
