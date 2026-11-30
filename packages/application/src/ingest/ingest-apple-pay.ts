import {
  type CategoryId,
  categorizeMerchant,
  type DomainError,
  domainError,
  err,
  type Money,
  ok,
  parseMoneyText,
  type Result,
} from '@nido/domain';
import type { Clock } from '../shared/clock';
import type { DataError } from '../shared/errors';

/** Lo que manda el Atajo «Al pagar con Apple Pay». */
export interface ApplePayPayload {
  readonly amount: string;
  readonly merchant: string;
  /** Nombre de la tarjeta en Wallet (ej. «BBVA Azul»). */
  readonly card?: string;
  /** ISO 8601; si no viene, se usa la hora en que llegó. */
  readonly occurredAt?: string;
  readonly latitude?: number;
  readonly longitude?: number;
  readonly locationLabel?: string;
}

export interface TokenOwner {
  readonly tokenId: string;
  readonly userId: string;
  readonly householdId: string;
}

export interface PendingTransactionDraft {
  readonly householdId: string;
  readonly userId: string;
  readonly accountId: string | null;
  readonly amount: Money;
  readonly merchant: string;
  readonly categoryId: CategoryId | null;
  readonly occurredAt: Date;
  readonly location: { latitude: number; longitude: number; label: string | null } | null;
}

/** Puertos del backend de ingesta (implementados con la llave de servicio de Supabase). */
export interface IngestPorts {
  readonly hashToken: (token: string) => Promise<string>;
  readonly findTokenOwner: (tokenHash: string) => Promise<Result<TokenOwner | null, DataError>>;
  readonly markTokenUsed: (tokenId: string, at: Date) => Promise<void>;
  readonly findAccountByWalletName: (
    householdId: string,
    ownerId: string,
    card: string,
  ) => Promise<Result<string | null, DataError>>;
  readonly createPendingTransaction: (
    draft: PendingTransactionDraft,
  ) => Promise<Result<string, DataError>>;
  readonly saveRawEvent: (event: {
    householdId: string;
    userId: string;
    payload: ApplePayPayload;
    transactionId: string | null;
    error: string | null;
  }) => Promise<Result<void, DataError>>;
  readonly clock: Clock;
}

export type IngestErrorCode = 'INVALID_TOKEN' | 'INVALID_PAYLOAD';
export type IngestError = DomainError<IngestErrorCode> | DataError;

const MAX_MERCHANT_LENGTH = 120;
const UNKNOWN_MERCHANT = 'Compra con Apple Pay';

const parseDate = (value: string | undefined, fallback: Date): Date => {
  if (!value) return fallback;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
};

const locationOf = (payload: ApplePayPayload): PendingTransactionDraft['location'] =>
  typeof payload.latitude === 'number' && typeof payload.longitude === 'number'
    ? {
        latitude: payload.latitude,
        longitude: payload.longitude,
        label: payload.locationLabel?.trim() || null,
      }
    : null;

/**
 * Recibe un pago de Apple Pay enviado por el Atajo y lo deja en la bandeja como pendiente.
 * Siempre guarda el evento crudo (también los inválidos) para poder diagnosticar formatos nuevos.
 */
export class IngestApplePayPayment {
  constructor(private readonly ports: IngestPorts) {}

  async execute(
    token: string,
    payload: ApplePayPayload,
  ): Promise<Result<{ transactionId: string }, IngestError>> {
    const owner = await this.ports.findTokenOwner(await this.ports.hashToken(token));
    if (!owner.ok) return owner;
    if (!owner.value) return err(domainError('INVALID_TOKEN', 'El atajo no está autorizado.'));
    const { householdId, userId, tokenId } = owner.value;
    await this.ports.markTokenUsed(tokenId, this.ports.clock.now());

    const amount = parseMoneyText(payload.amount);
    if (!amount.ok || amount.value.cents <= 0) {
      const message = `Monto no reconocido: «${payload.amount}»`;
      await this.ports.saveRawEvent({
        householdId,
        userId,
        payload,
        transactionId: null,
        error: message,
      });
      return err(domainError('INVALID_PAYLOAD', message));
    }

    const merchant = payload.merchant.trim().slice(0, MAX_MERCHANT_LENGTH) || UNKNOWN_MERCHANT;
    const account = payload.card
      ? await this.ports.findAccountByWalletName(householdId, userId, payload.card)
      : ok(null);
    if (!account.ok) return account;

    const created = await this.ports.createPendingTransaction({
      householdId,
      userId,
      accountId: account.value,
      amount: amount.value,
      merchant,
      categoryId: categorizeMerchant(merchant),
      occurredAt: parseDate(payload.occurredAt, this.ports.clock.now()),
      location: locationOf(payload),
    });
    if (!created.ok) return created;

    await this.ports.saveRawEvent({
      householdId,
      userId,
      payload,
      transactionId: created.value,
      error: null,
    });
    return ok({ transactionId: created.value });
  }
}
