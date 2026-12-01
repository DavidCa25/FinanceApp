import { CAPTURE_CHANNELS, type MessageTemplate } from './message-template';

const CURRENCY = String.raw`(?<currency>MXN|USD|EUR|GBP|CAD)?`;
const AMOUNT = String.raw`${CURRENCY}\s?(?:MX)?\$?\s?(?<amount>[0-9][0-9.,]*)`;
const LAST4 = String.raw`(?:terminaci[oó]n|terminada en|termina en|term\.?|tarjeta|\*{1,4}|x{2,4})\s*(?<last4>[0-9]{4})\b`;
const MERCHANT = String.raw`\b(?:en|a|comercio:?)\s+(?<merchant>[^$]+?)(?=\s+(?:con|por|el|de tu|tarjeta|cuenta|aprobad|autorizad|realizad)\b|[.,]|$)`;

/** Dato opcional en cualquier parte del resto del texto (se captura si existe). */
/** Palabras con las que los bancos en México anuncian un gasto. */
const PURCHASE_WORDS = String.raw`compra|cargo|consumo|pago|retiro|cobro|domiciliaci[oó]n|usaste tu tarjeta|transacci[oó]n|disposici[oó]n|autoriza(?:mos|da|do)|aprobad[ao]|realizaste|se realiz[oó]`;
const PURCHASE = new RegExp(PURCHASE_WORDS, 'i');

const optional = (pattern: string): string => `(?=(?:.*?${pattern})?)`;

/**
 * Plantillas genéricas para avisos en español. Cubren las frases típicas de compra en
 * cualquier orden. Las plantillas de cada banco (`BANK_MESSAGE_TEMPLATES`) se prueban antes.
 */
export const GENERIC_MESSAGE_TEMPLATES: readonly MessageTemplate[] = [
  {
    id: 'generic-refund',
    bankId: null,
    channels: CAPTURE_CHANNELS,
    detect: /devoluci[oó]n|reembolso|reverso|cancelaci[oó]n de (?:compra|cargo)/i,
    extract: new RegExp(`\\$\\s?(?<amount>[0-9][0-9.,]*)(?:.*?${MERCHANT})?`, 'i'),
    kind: 'refund',
  },
  {
    // «Consumo en COMERCIO. Se realizó una compra el 21/04/20 a tu tarjeta 6543, por un monto de $308.4»
    id: 'generic-consumo-title',
    bankId: null,
    channels: CAPTURE_CHANNELS,
    detect: /^consumo en /i,
    extract: new RegExp(
      `^consumo en\\s+(?<merchant>.+?)\\.\\s${optional(String.raw`\bel\s+(?<date>\d{1,2}/\d{1,2}/\d{2,4})`)}${optional(LAST4)}.*?monto de\\s+${AMOUNT}`,
      'i',
    ),
    kind: 'charge',
  },
  {
    id: 'generic-merchant-after-amount',
    bankId: null,
    channels: CAPTURE_CHANNELS,
    detect: PURCHASE,
    extract: new RegExp(`(?:por|de)\\s+${AMOUNT}.*?${MERCHANT}(?:.*?${LAST4})?`, 'i'),
    kind: 'charge',
  },
  {
    id: 'generic-merchant-before-amount',
    bankId: null,
    channels: CAPTURE_CHANNELS,
    detect: PURCHASE,
    extract: new RegExp(
      `(?:${LAST4}.*?)?\\b(?:en|a)\\s+(?<merchant>[^$]+?)\\s+(?:por|de)\\s+${AMOUNT}`,
      'i',
    ),
    kind: 'charge',
  },
  {
    id: 'generic-amount-only',
    bankId: null,
    channels: CAPTURE_CHANNELS,
    detect: PURCHASE,
    extract: new RegExp(`\\$\\s?(?<amount>[0-9][0-9.,]*)(?:.*?${LAST4})?`, 'i'),
    kind: 'charge',
  },
];
