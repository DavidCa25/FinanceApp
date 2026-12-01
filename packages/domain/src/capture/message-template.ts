import { CalendarDate } from '../calendar/calendar-date';
import type { Money } from '../money/money';
import { parseMoneyText } from '../money/parse-money-text';
import { type DomainError, domainError } from '../shared/domain-error';
import { err, ok, type Result } from '../shared/result';

/** Por dónde llegó el texto del banco. */
export const CAPTURE_CHANNELS = ['notification', 'sms', 'email', 'screenshot'] as const;
export type CaptureChannel = (typeof CAPTURE_CHANNELS)[number];

/**
 * Cargo normal, devolución (resta del gasto) o transferencia entre cuentas propias
 * (pago de tarjeta, retiro en cajero, traspaso al ahorro): no es gasto.
 */
export type ChargeKind = 'charge' | 'refund' | 'transfer';

/**
 * Plantilla de un aviso bancario: cómo reconocerlo y de dónde sacar cada dato.
 * `extract` usa grupos con nombre: `amount` (obligatorio); `merchant`, `last4`, `currency`
 * y `date` (dd/mm/aa, dd/mm/aaaa o aaaa-mm-dd) son opcionales.
 */
export interface MessageTemplate {
  readonly id: string;
  readonly bankId: string | null;
  readonly channels: readonly CaptureChannel[];
  readonly detect: RegExp;
  readonly extract: RegExp;
  readonly kind: ChargeKind;
}

export interface ParsedCharge {
  /** En pesos cuando `currency` es MXN; si es otra moneda, el monto original (se confirma en pesos). */
  readonly amount: Money;
  /** Código ISO: MXN, USD, GBP… */
  readonly currency: string;
  readonly occurredOn: CalendarDate | null;
  readonly merchant: string;
  readonly cardLast4: string | null;
  readonly bankId: string | null;
  readonly kind: ChargeKind;
  readonly templateId: string;
}

export type ParseMessageError = DomainError<'MESSAGE_UNRECOGNIZED'>;

const unrecognized = (): ParseMessageError =>
  domainError('MESSAGE_UNRECOGNIZED', 'No reconocemos este aviso. Puedes enseñarnos su formato.');

const cleanMerchant = (raw: string | undefined): string =>
  (raw ?? '')
    .replace(/\s+/g, ' ')
    .replace(/[.,;:\s]+$/, '')
    .trim();

export const LOCAL_CURRENCY = 'MXN';
const TWO_DIGIT_YEAR_BASE = 2000;
const TWO_DIGITS = 2;

const normalizeCurrency = (raw: string | undefined): string => {
  const code = raw?.trim().toUpperCase();
  return code && /^[A-Z]{3}$/.test(code) ? code : LOCAL_CURRENCY;
};

/** Fecha del aviso; si no viene o no es válida, se usa la hora en que llegó. */
const parseMessageDate = (raw: string | undefined): CalendarDate | null => {
  if (!raw) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  const local = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(raw);
  const [year, month, day] = iso
    ? [Number(iso[1]), Number(iso[2]), Number(iso[3])]
    : local
      ? [
          Number(local[3]) + (local[3]?.length === TWO_DIGITS ? TWO_DIGIT_YEAR_BASE : 0),
          Number(local[2]),
          Number(local[1]),
        ]
      : [Number.NaN, Number.NaN, Number.NaN];
  if (!Number.isInteger(year) || month < 1 || month > 12 || day < 1) return null;
  const lastDay = CalendarDate.lastDayOfMonth(year, month).day;
  return day <= lastDay ? CalendarDate.of(year, month, day) : null;
};

const applyTemplate = (template: MessageTemplate, text: string): ParsedCharge | null => {
  if (!template.detect.test(text)) return null;
  const groups = template.extract.exec(text)?.groups;
  if (!groups?.amount) return null;
  const amount = parseMoneyText(groups.amount);
  if (!amount.ok || amount.value.isNegative() || amount.value.isZero()) return null;
  return {
    amount: amount.value,
    currency: normalizeCurrency(groups.currency),
    occurredOn: parseMessageDate(groups.date),
    merchant: cleanMerchant(groups.merchant),
    cardLast4: groups.last4 ?? null,
    bankId: template.bankId,
    kind: template.kind,
    templateId: template.id,
  };
};

/**
 * Cadena de responsabilidad: prueba cada plantilla del canal en orden y la primera que entiende
 * el texto gana. Las plantillas de banco van antes que las genéricas.
 */
/** Una notificación de iOS trae título y cuerpo; se leen como un solo texto. */
export const notificationText = (title: string, body: string): string =>
  [title.trim(), body.trim()].filter(Boolean).join('. ');

export const parseBankMessage = (
  text: string,
  channel: CaptureChannel,
  templates: readonly MessageTemplate[],
): Result<ParsedCharge, ParseMessageError> => {
  const normalized = text.replace(/\s+/g, ' ').trim();
  for (const template of templates) {
    if (!template.channels.includes(channel)) continue;
    const parsed = applyTemplate(template, normalized);
    if (parsed) return ok(parsed);
  }
  return err(unrecognized());
};
