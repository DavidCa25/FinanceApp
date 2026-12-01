import { describe, expect, it } from 'vitest';
import { GENERIC_MESSAGE_TEMPLATES } from './generic-templates';
import { type MessageTemplate, parseBankMessage } from './message-template';

const parse = (text: string) => parseBankMessage(text, 'notification', GENERIC_MESSAGE_TEMPLATES);

describe('parseBankMessage con plantillas genéricas', () => {
  it('entiende «compra por $X en COMERCIO con tarjeta terminación 1234»', () => {
    const result = parse(
      'Compra por $1,184.50 en SUPERAMA POLANCO con tu tarjeta terminación 2210.',
    );
    expect(result.ok && result.value).toMatchObject({
      merchant: 'SUPERAMA POLANCO',
      cardLast4: '2210',
      kind: 'charge',
    });
    expect(result.ok && result.value.amount.cents).toBe(118_450);
  });

  it('entiende el comercio antes del monto', () => {
    const result = parse('Realizaste una compra en OXXO REFORMA por $45.00');
    expect(result.ok && result.value.merchant).toBe('OXXO REFORMA');
    expect(result.ok && result.value.amount.cents).toBe(4_500);
  });

  it('reconoce devoluciones', () => {
    const result = parse('Devolución de $299.00 en AMAZON MX a tu tarjeta *4455');
    expect(result.ok && result.value.kind).toBe('refund');
  });

  it('si no hay comercio, al menos rescata el monto', () => {
    const result = parse('Se realizó un cargo de $89.90 a tu tarjeta ****1234');
    expect(result.ok && result.value.amount.cents).toBe(8_990);
  });

  it('un aviso que no es de compra no se reconoce', () => {
    const result = parse('Tu estado de cuenta ya está disponible');
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error.code).toBe('MESSAGE_UNRECOGNIZED');
  });

  it('las plantillas de banco ganan sobre las genéricas y respetan el canal', () => {
    const bank: MessageTemplate = {
      id: 'banco-x-sms-v1',
      bankId: 'banco-x',
      channels: ['sms'],
      detect: /BancoX/,
      extract: /Cargo (?<amount>[0-9.,]+) (?<merchant>.+?) TDC (?<last4>\d{4})/,
      kind: 'charge',
    };
    const templates = [bank, ...GENERIC_MESSAGE_TEMPLATES];
    const sms = parseBankMessage('BancoX: Cargo 120.00 CINEPOLIS TDC 9876', 'sms', templates);
    expect(sms.ok && sms.value).toMatchObject({ templateId: 'banco-x-sms-v1', bankId: 'banco-x' });
    const notification = parseBankMessage(
      'BancoX: Cargo 120.00 CINEPOLIS TDC 9876',
      'notification',
      templates,
    );
    expect(notification.ok && notification.value.templateId).not.toBe('banco-x-sms-v1');
  });
});
