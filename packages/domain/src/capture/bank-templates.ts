import type { MessageTemplate } from './message-template';

/**
 * Plantillas por banco, construidas con avisos reales. Cada una tiene su ejemplo en
 * `bank-templates.test.ts`. Para agregar un banco: copiar un aviso real (con datos cambiados),
 * escribir su plantilla aquí y su prueba allá.
 */
export const BANK_MESSAGE_TEMPLATES: readonly MessageTemplate[] = [
  {
    // Correo «Tu compra se registró exitosamente» de Stori.
    id: 'stori-email-v1',
    bankId: 'stori',
    channels: ['email'],
    detect: /stori/i,
    extract:
      /terminaci[oó]n\s*(?<last4>\d{4}).*?Monto\s*\$\s?(?<amount>[\d.,]+)\s*Cu[aá]ndo\s*(?<date>\d{4}-\d{2}-\d{2}).*?D[oó]nde\s*(?<merchant>.+?)\s*Folio/i,
    kind: 'charge',
  },
  {
    // Notificación «Compra aprobada por USD 2,46 en COMERCIO con la tarjeta de débito terminada en 1234».
    // Ejemplo de BBVA Argentina; falta confirmar que BBVA México use el mismo texto.
    id: 'bbva-notification-v1',
    bankId: 'bbva',
    channels: ['notification'],
    detect: /compra aprobada por/i,
    extract:
      /compra aprobada por\s+(?:(?<currency>[A-Z]{3})\s?)?\$?\s?(?<amount>[\d.,]+)\s+en\s+(?<merchant>.+?)\s+con (?:la|tu) tarjeta.*?terminada en\s*(?<last4>\d{4})/i,
    kind: 'charge',
  },
];
