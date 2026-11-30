import { describe, expect, it } from 'vitest';
import { Money } from '../money/money';
import { type ChargeFingerprint, findDuplicate } from './dedupe';
import { textSimilarity } from './text-similarity';

const HOUR = 3_600_000;
const pesos = (value: number) => {
  const money = Money.fromPesos(value);
  if (!money.ok) throw new Error('monto inválido');
  return money.value;
};
const charge = (overrides: Partial<ChargeFingerprint>): ChargeFingerprint => ({
  id: 'existing',
  amount: pesos(1184.5),
  occurredAtMs: 0,
  accountId: null,
  cardLast4: '2210',
  merchant: 'SUPERAMA POLANCO',
  ...overrides,
});

describe('findDuplicate', () => {
  it('Apple Pay y el SMS del mismo cargo son el mismo movimiento', () => {
    const fromSms = charge({ id: 'sms', merchant: 'SUPERAMA POLANCO CDMX', occurredAtMs: HOUR });
    expect(findDuplicate(fromSms, [charge({ merchant: 'Superama' })])).toEqual({
      kind: 'duplicate',
      matchId: 'existing',
    });
  });

  it('mismo monto pero comercio distinto: pregunta', () => {
    const other = charge({ id: 'new', merchant: 'Liverpool' });
    expect(findDuplicate(other, [charge({})]).kind).toBe('possible-duplicate');
  });

  it('fuera de 48 horas o en otra tarjeta es un cargo nuevo', () => {
    expect(findDuplicate(charge({ id: 'n', occurredAtMs: 49 * HOUR }), [charge({})]).kind).toBe(
      'new',
    );
    expect(findDuplicate(charge({ id: 'n', cardLast4: '9999' }), [charge({})]).kind).toBe('new');
  });

  it('montos distintos nunca son duplicado', () => {
    expect(findDuplicate(charge({ id: 'n', amount: pesos(1184) }), [charge({})]).kind).toBe('new');
  });
});

describe('textSimilarity', () => {
  it('ignora mayúsculas y acentos', () => {
    expect(textSimilarity('Cinépolis', 'CINEPOLIS')).toBe(1);
    expect(textSimilarity('Netflix', 'Spotify')).toBeLessThan(0.2);
  });
});
