import { CAPTURE_CHANNELS, type MessageTemplate } from './message-template';

const AMOUNT = String.raw`(?:MXN|MX)?\s?\$\s?(?<amount>[0-9][0-9.,]*)`;
const LAST4 = String.raw`(?:terminaci[oó]n|term\.?|termina en|con terminaci[oó]n|\*{1,4}|x{2,4})\s*(?<last4>[0-9]{4})`;
const MERCHANT = String.raw`\b(?:en|a|comercio:?)\s+(?<merchant>[^$]+?)(?=\s+(?:con|por|el|de tu|tarjeta|cuenta|aprobad|autorizad|realizad)\b|[.,]|$)`;

/**
 * Plantillas genéricas para avisos en español de México. Cubren la frase típica
 * «compra por $X en COMERCIO con tu tarjeta terminación 1234» en cualquier orden.
 * Las plantillas de cada banco (con avisos reales) se agregan antes que estas.
 */
export const GENERIC_MESSAGE_TEMPLATES: readonly MessageTemplate[] = [
  {
    id: 'generic-refund',
    bankId: null,
    channels: CAPTURE_CHANNELS,
    detect: /devoluci[oó]n|reembolso|reverso|cancelaci[oó]n de (?:compra|cargo)/i,
    extract: new RegExp(`${AMOUNT}(?:.*?${MERCHANT})?`, 'i'),
    kind: 'refund',
  },
  {
    id: 'generic-merchant-after-amount',
    bankId: null,
    channels: CAPTURE_CHANNELS,
    detect: /compra|cargo|pago|consumo|retiro/i,
    extract: new RegExp(`${AMOUNT}.*?${MERCHANT}(?:.*?${LAST4})?`, 'i'),
    kind: 'charge',
  },
  {
    id: 'generic-merchant-before-amount',
    bankId: null,
    channels: CAPTURE_CHANNELS,
    detect: /compra|cargo|pago|consumo/i,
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
    detect: /compra|cargo|consumo/i,
    extract: new RegExp(`${AMOUNT}(?:.*?${LAST4})?`, 'i'),
    kind: 'charge',
  },
];
