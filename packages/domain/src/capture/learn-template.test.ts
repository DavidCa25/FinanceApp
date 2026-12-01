import { describe, expect, it } from 'vitest';
import { learnTemplate, templateFromLearned } from './learn-template';
import { notificationText, parseBankMessage } from './message-template';

const learnFrom = (example: string, marks: Parameters<typeof learnTemplate>[1]) => {
  const spec = learnTemplate(example, marks);
  if (!spec.ok) throw new Error(spec.error.message);
  const template = templateFromLearned({
    id: 't1',
    bankId: 'plata',
    channel: 'notification',
    pattern: spec.value.pattern,
  });
  if (!template) throw new Error('patrón inválido');
  return template;
};

describe('learnTemplate: el sistema aprende un formato nuevo con un ejemplo', () => {
  const example = notificationText(
    'Plata',
    'Pagaste $1,250.00 en LIVERPOOL INSURGENTES con tu tarjeta •4321 el 02/12 a las 14:05',
  );
  const template = learnFrom(example, {
    amount: '$1,250.00',
    merchant: 'LIVERPOOL INSURGENTES',
    last4: '4321',
  });

  it('reconoce el siguiente aviso del mismo banco con otros datos', () => {
    const next = notificationText(
      'Plata',
      'Pagaste $89.50 en STARBUCKS ROMA NORTE con tu tarjeta •9876 el 15/12 a las 08:30',
    );
    const result = parseBankMessage(next, 'notification', [template]);
    expect(result.ok && result.value).toMatchObject({
      merchant: 'STARBUCKS ROMA NORTE',
      cardLast4: '9876',
      bankId: 'plata',
      templateId: 'learned:t1',
    });
    expect(result.ok && result.value.amount.cents).toBe(8_950);
  });

  it('no confunde avisos con otra forma', () => {
    const other = notificationText('Plata', 'Tu pago de $3,000.00 fue recibido. ¡Gracias!');
    expect(parseBankMessage(other, 'notification', [template]).ok).toBe(false);
  });

  it('el comercio al final del aviso se lleva el resto del texto', () => {
    const tail = learnFrom('Cargo por $45.00 en OXXO CENTRO', {
      amount: '45.00',
      merchant: 'OXXO CENTRO',
    });
    const result = parseBankMessage('Cargo por $120.00 en FARMACIA SAN PABLO', 'notification', [
      tail,
    ]);
    expect(result.ok && result.value.merchant).toBe('FARMACIA SAN PABLO');
  });

  it('avisa si lo marcado no está en el texto o se repite', () => {
    const missing = learnTemplate('Cargo por $45.00', { amount: '$99' });
    expect(!missing.ok && missing.error.code).toBe('MARK_NOT_FOUND');
    const overlap = learnTemplate('Cargo 4500 en OXXO', { amount: '4500', last4: '4500' });
    expect(!overlap.ok && overlap.error.code).toBe('MARKS_OVERLAP');
  });

  it('ignora patrones dañados guardados en la base', () => {
    expect(
      templateFromLearned({ id: 'x', bankId: null, channel: 'sms', pattern: '(?<amount>[0-9' }),
    ).toBeNull();
  });
});
