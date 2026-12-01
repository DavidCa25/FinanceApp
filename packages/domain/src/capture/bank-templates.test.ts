import { describe, expect, it } from 'vitest';
import { BANK_MESSAGE_TEMPLATES } from './bank-templates';
import { GENERIC_MESSAGE_TEMPLATES } from './generic-templates';
import { type CaptureChannel, notificationText, parseBankMessage } from './message-template';

const ALL_TEMPLATES = [...BANK_MESSAGE_TEMPLATES, ...GENERIC_MESSAGE_TEMPLATES];
const parse = (text: string, channel: CaptureChannel) =>
  parseBankMessage(text, channel, ALL_TEMPLATES);

/** Avisos reales con números de tarjeta y folios cambiados. */
describe('avisos reales por banco', () => {
  it('Stori: correo de compra', () => {
    const email = [
      'Tu compra se registró exitosamente',
      'Hola, Jesus David',
      'Tu compra se completó correctamente con tu tarjeta de crédito Stori con terminación 8507.',
      'A continuación te compartimos más detalles relacionados con la compra:',
      'Monto $850.00',
      'Cuándo 2026-10-17 a las 23:21:05',
      'Dónde PAYU *GOOGLE CLOUD',
      'Folio de operación 26101700000000000000000000000001',
    ].join('\n');
    const result = parse(email, 'email');
    expect(result.ok && result.value).toMatchObject({
      templateId: 'stori-email-v1',
      bankId: 'stori',
      merchant: 'PAYU *GOOGLE CLOUD',
      cardLast4: '8507',
      currency: 'MXN',
    });
    expect(result.ok && result.value.amount.cents).toBe(85_000);
    expect(result.ok && result.value.occurredOn?.toISO()).toBe('2026-10-17');
  });

  it('BBVA: compra aprobada en otra moneda', () => {
    const text = notificationText(
      'Compra aprobada',
      'Compra aprobada por USD 2,46 en Express By Holiday Inn con la tarjeta de débito terminada en 1234',
    );
    const result = parse(text, 'notification');
    expect(result.ok && result.value).toMatchObject({
      templateId: 'bbva-notification-v1',
      merchant: 'Express By Holiday Inn',
      cardLast4: '1234',
      currency: 'USD',
    });
    expect(result.ok && result.value.amount.cents).toBe(246);
  });

  it('notificación con el comercio en el título', () => {
    const text = notificationText(
      'Consumo en Abarrotes - Toño',
      'Se realizó una compra el 21/04/20 a tu tarjeta 6543, por un monto de $308.4 pesos.',
    );
    const result = parse(text, 'notification');
    expect(result.ok && result.value).toMatchObject({
      templateId: 'generic-consumo-title',
      merchant: 'Abarrotes - Toño',
      cardLast4: '6543',
      currency: 'MXN',
    });
    expect(result.ok && result.value.amount.cents).toBe(30_840);
    expect(result.ok && result.value.occurredOn?.toISO()).toBe('2020-04-21');
  });
});

describe('transferencias entre cuentas propias', () => {
  it('un pago a la tarjeta no es compra', () => {
    const result = parse(
      'Recibimos tu pago de $5,000.00 a tu tarjeta terminación 2210',
      'notification',
    );
    expect(result.ok && result.value).toMatchObject({ kind: 'transfer', cardLast4: '2210' });
    const atm = parse('Retiro en cajero por $500.00 con tu tarjeta terminación 1111', 'sms');
    expect(atm.ok && atm.value.kind).toBe('transfer');
  });
});
