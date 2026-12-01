import {
  BANK_MESSAGE_TEMPLATES,
  type CalendarDate,
  type CaptureChannel,
  type CategoryId,
  type ChargeFingerprint,
  type ChargeKind,
  categorizeWithLearned,
  detectInstallments,
  domainError,
  err,
  findDuplicate,
  GENERIC_MESSAGE_TEMPLATES,
  type LearnedCategory,
  LOCAL_CURRENCY,
  type MessageTemplate,
  type Money,
  notificationText,
  ok,
  parseBankMessage,
  parseChargeListing,
  parseReceiptText,
  type Result,
  templateFromLearned,
} from '@nido/domain';
import type { DataError } from '../shared/errors';
import type { TransactionSource } from '../transactions/transaction';
import {
  authenticateIngestToken,
  type IngestError,
  type IngestTokenPorts,
  type TokenOwner,
} from './ingest-auth';

/** Canales que llegan como texto (todo menos Apple Pay, que trae datos estructurados). */
export type TextChannel = CaptureChannel | 'statement' | 'receipt';

export interface StoredTemplate {
  readonly id: string;
  readonly channel: CaptureChannel;
  readonly source: string | null;
  readonly pattern: string;
}

export interface CapturedChargeDraft {
  readonly householdId: string;
  readonly userId: string;
  readonly accountId: string | null;
  readonly kind: 'expense' | 'refund' | 'transfer';
  /** Transferencias: cuenta a la que llegó el dinero (ej. el pago de una tarjeta). */
  readonly transferAccountId: string | null;
  readonly amount: Money;
  readonly merchant: string;
  readonly categoryId: CategoryId | null;
  readonly occurredAt: Date;
  readonly source: TransactionSource;
  readonly cardLast4: string | null;
  readonly originalCurrency: string | null;
  readonly possibleDuplicateOf: string | null;
}

export type RawEventStatus = 'processed' | 'unrecognized' | 'duplicate' | 'failed';

export interface RawEventRecord {
  readonly householdId: string;
  readonly userId: string;
  readonly channel: TextChannel;
  readonly source: string | null;
  readonly message: string;
  readonly payload: Record<string, unknown>;
  readonly status: RawEventStatus;
  readonly transactionId: string | null;
  readonly error: string | null;
}

/** Puertos del backend para la captura de textos de bancos. */
export interface CapturePorts extends IngestTokenPorts {
  readonly learnedTemplates: (householdId: string) => Promise<Result<StoredTemplate[], DataError>>;
  readonly learnedCategories: (
    householdId: string,
  ) => Promise<Result<LearnedCategory[], DataError>>;
  readonly findAccountByLast4: (
    householdId: string,
    userId: string,
    last4: string,
  ) => Promise<Result<MatchedAccount | null, DataError>>;
  /** Cargos recientes del hogar (para no registrar dos veces el mismo). */
  readonly recentCharges: (
    householdId: string,
    since: Date,
    kind: CapturedChargeDraft['kind'],
  ) => Promise<Result<ChargeFingerprint[], DataError>>;
  readonly createCapturedCharge: (draft: CapturedChargeDraft) => Promise<Result<string, DataError>>;
  readonly saveRawEvent: (event: RawEventRecord) => Promise<Result<void, DataError>>;
  /** Guarda los MSI detectados (sin repetir) y devuelve cuántos eran nuevos. */
  readonly saveDetectedInstallments: (
    householdId: string,
    userId: string,
    installments: readonly DetectedInstallmentDraft[],
  ) => Promise<Result<number, DataError>>;
}

export interface BankMessagePayload {
  readonly channel: Extract<CaptureChannel, 'notification' | 'sms' | 'email'>;
  /** App o remitente: «BBVA México», «Plata», «22621». */
  readonly source?: string;
  readonly title?: string;
  readonly body: string;
}

export interface ListingPayload {
  readonly channel: 'screenshot' | 'statement';
  readonly source?: string;
  readonly text: string;
}

export interface ReceiptPayload {
  readonly text: string;
}

export type CaptureOutcome =
  | { readonly status: 'pending'; readonly transactionId: string }
  | { readonly status: 'duplicate'; readonly transactionId: string }
  | { readonly status: 'unrecognized' };

export interface ListingOutcome {
  readonly created: number;
  readonly duplicates: number;
  /** Compras a meses encontradas en el estado de cuenta y agregadas a MSI. */
  readonly installments: number;
}

/** Cuenta encontrada por su terminación: si es de crédito, un pago hacia ella es transferencia. */
export interface MatchedAccount {
  readonly id: string;
  readonly isCredit: boolean;
}

export interface DetectedInstallmentDraft {
  readonly description: string;
  readonly total: Money;
  readonly months: number;
  readonly firstPayment: CalendarDate;
}

const DEDUPE_LOOKBACK_DAYS = 3;
const MILLISECONDS_PER_DAY = 86_400_000;
const MAX_MERCHANT_LENGTH = 120;
const MAX_MESSAGE_LENGTH = 20_000;
const MAX_LISTING_CHARGES = 200;
const UNKNOWN_MERCHANT: Readonly<Record<TextChannel, string>> = {
  notification: 'Compra con tarjeta',
  sms: 'Compra con tarjeta',
  email: 'Compra con tarjeta',
  screenshot: 'Movimiento de la app del banco',
  statement: 'Movimiento del estado de cuenta',
  receipt: 'Compra con ticket',
};
/** Mediodía en México (UTC−6) para fechas sin hora. */
const MIDDAY_UTC_HOUR = 18;

interface ChargeCandidate {
  readonly amount: Money;
  readonly currency: string;
  readonly merchant: string;
  readonly cardLast4: string | null;
  readonly occurredOn: CalendarDate | null;
  readonly kind: ChargeKind;
}

const dateOf = (day: CalendarDate | null, fallback: Date): Date =>
  day ? new Date(Date.UTC(day.year, day.month - 1, day.day, MIDDAY_UTC_HOUR)) : fallback;

const sourceFor = (channel: TextChannel): TransactionSource => channel;

/**
 * Tubería de captura: texto del banco → plantilla (aprendida, del banco o genérica) → ¿ya existe?
 * → categoría (aprendida o sugerida) → pendiente en la bandeja. Lo que no se entiende queda guardado
 * como «no reconocido» para enseñarle el formato desde la app.
 */
export class CapturePipeline {
  constructor(private readonly ports: CapturePorts) {}

  async ingestMessage(
    token: string,
    payload: BankMessagePayload,
  ): Promise<Result<CaptureOutcome, IngestError>> {
    const owner = await authenticateIngestToken(this.ports, token);
    if (!owner.ok) return owner;
    const message = notificationText(payload.title ?? '', payload.body).slice(
      0,
      MAX_MESSAGE_LENGTH,
    );
    if (!message) return err(domainError('INVALID_PAYLOAD', 'El aviso llegó vacío.'));

    const templates = await this.templatesFor(owner.value.householdId);
    if (!templates.ok) return templates;
    const parsed = parseBankMessage(message, payload.channel, templates.value);
    const event = this.eventBase(owner.value, payload.channel, payload.source, message, {
      ...payload,
    });

    if (!parsed.ok) {
      const saved = await this.ports.saveRawEvent({
        ...event,
        status: 'unrecognized',
        error: parsed.error.message,
      });
      return saved.ok ? ok({ status: 'unrecognized' }) : saved;
    }
    return this.record(owner.value, payload.channel, event, parsed.value);
  }

  async ingestListing(
    token: string,
    payload: ListingPayload,
  ): Promise<Result<ListingOutcome, IngestError>> {
    const owner = await authenticateIngestToken(this.ports, token);
    if (!owner.ok) return owner;
    const text = payload.text.slice(0, MAX_MESSAGE_LENGTH);
    const charges = parseChargeListing(text, this.ports.clock.now().getUTCFullYear()).slice(
      0,
      MAX_LISTING_CHARGES,
    );
    const event = this.eventBase(owner.value, payload.channel, payload.source, text, {
      ...payload,
    });
    if (charges.length === 0 && detectInstallments(text).length === 0) {
      const saved = await this.ports.saveRawEvent({
        ...event,
        status: 'unrecognized',
        error: 'No encontramos movimientos en el texto.',
      });
      return saved.ok ? ok({ created: 0, duplicates: 0, installments: 0 }) : saved;
    }

    const installments = await this.saveInstallments(owner.value, payload, text);
    if (!installments.ok) return installments;
    let created = 0;
    let duplicates = 0;
    for (const charge of charges) {
      const outcome = await this.record(owner.value, payload.channel, event, {
        ...charge,
        currency: LOCAL_CURRENCY,
        cardLast4: null,
      });
      if (!outcome.ok) return outcome;
      if (outcome.value.status === 'pending') created += 1;
      else duplicates += 1;
    }
    return ok({ created, duplicates, installments: installments.value });
  }

  /** En un estado de cuenta, los renglones «3 de 12» se vuelven planes de MSI (sin repetir). */
  private async saveInstallments(
    owner: TokenOwner,
    payload: ListingPayload,
    text: string,
  ): Promise<Result<number, DataError>> {
    if (payload.channel !== 'statement') return ok(0);
    const statementMonth = this.ports.clock.today();
    const drafts = detectInstallments(text).map((item) => ({
      description: item.description,
      total: item.monthlyPayment.multiply(item.months),
      months: item.months,
      firstPayment: statementMonth.addMonths(1 - item.paymentNumber),
    }));
    return drafts.length === 0
      ? ok(0)
      : this.ports.saveDetectedInstallments(owner.householdId, owner.userId, drafts);
  }

  async ingestReceipt(
    token: string,
    payload: ReceiptPayload,
  ): Promise<Result<CaptureOutcome, IngestError>> {
    const owner = await authenticateIngestToken(this.ports, token);
    if (!owner.ok) return owner;
    const text = payload.text.slice(0, MAX_MESSAGE_LENGTH);
    const receipt = parseReceiptText(text, this.ports.clock.now().getUTCFullYear());
    const event = this.eventBase(owner.value, 'receipt', null, text, { ...payload });
    if (!receipt) {
      const saved = await this.ports.saveRawEvent({
        ...event,
        status: 'unrecognized',
        error: 'No encontramos el total.',
      });
      return saved.ok ? ok({ status: 'unrecognized' }) : saved;
    }
    return this.record(owner.value, 'receipt', event, {
      amount: receipt.total,
      currency: LOCAL_CURRENCY,
      merchant: receipt.merchant,
      cardLast4: null,
      occurredOn: receipt.occurredOn,
      kind: 'charge',
    });
  }

  private eventBase(
    owner: TokenOwner,
    channel: TextChannel,
    source: string | null | undefined,
    message: string,
    payload: Record<string, unknown>,
  ): Omit<RawEventRecord, 'status' | 'error'> {
    return {
      householdId: owner.householdId,
      userId: owner.userId,
      channel,
      source: source?.trim() || null,
      message,
      payload,
      transactionId: null,
    };
  }

  private async templatesFor(householdId: string): Promise<Result<MessageTemplate[], DataError>> {
    const stored = await this.ports.learnedTemplates(householdId);
    if (!stored.ok) return stored;
    const learned = stored.value
      .map((template) =>
        templateFromLearned({
          id: template.id,
          bankId: template.source,
          channel: template.channel,
          pattern: template.pattern,
        }),
      )
      .filter((template): template is MessageTemplate => template !== null);
    return ok([...learned, ...BANK_MESSAGE_TEMPLATES, ...GENERIC_MESSAGE_TEMPLATES]);
  }

  private async record(
    owner: TokenOwner,
    channel: TextChannel,
    event: Omit<RawEventRecord, 'status' | 'error'>,
    charge: ChargeCandidate,
  ): Promise<Result<CaptureOutcome, IngestError>> {
    const { householdId, userId } = owner;
    const now = this.ports.clock.now();
    const occurredAt = dateOf(charge.occurredOn, now);
    const merchant = charge.merchant.slice(0, MAX_MERCHANT_LENGTH) || UNKNOWN_MERCHANT[channel];

    const account = charge.cardLast4
      ? await this.ports.findAccountByLast4(householdId, userId, charge.cardLast4)
      : ok(null);
    if (!account.ok) return account;

    const kind =
      charge.kind === 'refund' ? 'refund' : charge.kind === 'transfer' ? 'transfer' : 'expense';
    // Un pago que llega a una tarjeta de crédito es transferencia hacia ella; si no, sale de esa cuenta.
    const paysCard = kind === 'transfer' && account.value?.isCredit === true;
    const accountId = paysCard ? null : (account.value?.id ?? null);
    const transferAccountId = paysCard ? (account.value?.id ?? null) : null;
    const recent = await this.ports.recentCharges(
      householdId,
      new Date(occurredAt.getTime() - DEDUPE_LOOKBACK_DAYS * MILLISECONDS_PER_DAY),
      kind,
    );
    if (!recent.ok) return recent;
    const verdict = findDuplicate(
      {
        id: 'candidate',
        amount: charge.amount,
        occurredAtMs: occurredAt.getTime(),
        accountId: account.value?.id ?? null,
        cardLast4: charge.cardLast4,
        merchant,
      },
      recent.value,
    );
    if (verdict.kind === 'duplicate') {
      const saved = await this.ports.saveRawEvent({
        ...event,
        status: 'duplicate',
        transactionId: verdict.matchId,
        error: null,
      });
      return saved.ok ? ok({ status: 'duplicate', transactionId: verdict.matchId }) : saved;
    }

    const learned = await this.ports.learnedCategories(householdId);
    if (!learned.ok) return learned;
    const isForeign = charge.currency !== LOCAL_CURRENCY;
    const created = await this.ports.createCapturedCharge({
      householdId,
      userId,
      accountId,
      transferAccountId,
      kind,
      amount: charge.amount,
      merchant,
      categoryId: kind === 'expense' ? categorizeWithLearned(merchant, learned.value) : null,
      occurredAt,
      source: sourceFor(channel),
      cardLast4: charge.cardLast4,
      originalCurrency: isForeign ? charge.currency : null,
      possibleDuplicateOf: verdict.kind === 'possible-duplicate' ? verdict.matchId : null,
    });
    if (!created.ok) return created;

    const saved = await this.ports.saveRawEvent({
      ...event,
      status: 'processed',
      transactionId: created.value,
      error: null,
    });
    return saved.ok ? ok({ status: 'pending', transactionId: created.value }) : saved;
  }
}
