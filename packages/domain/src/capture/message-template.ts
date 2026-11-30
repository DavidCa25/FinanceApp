import type { Money } from '../money/money';
import { parseMoneyText } from '../money/parse-money-text';
import { type DomainError, domainError } from '../shared/domain-error';
import { err, ok, type Result } from '../shared/result';

/** Por dónde llegó el texto del banco. */
export const CAPTURE_CHANNELS = ['notification', 'sms', 'email', 'screenshot'] as const;
export type CaptureChannel = (typeof CAPTURE_CHANNELS)[number];

/** Cargo normal o devolución (la devolución resta en lugar de sumar). */
export type ChargeKind = 'charge' | 'refund';

/**
 * Plantilla de un aviso bancario: cómo reconocerlo y de dónde sacar cada dato.
 * `extract` usa grupos con nombre: `amount` (obligatorio), `merchant` y `last4` (opcionales).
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
  readonly amount: Money;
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

const applyTemplate = (template: MessageTemplate, text: string): ParsedCharge | null => {
  if (!template.detect.test(text)) return null;
  const groups = template.extract.exec(text)?.groups;
  if (!groups?.amount) return null;
  const amount = parseMoneyText(groups.amount);
  if (!amount.ok || amount.value.isNegative() || amount.value.isZero()) return null;
  return {
    amount: amount.value,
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
