import { CARD_STYLES, cardStyleFor } from './card-styles';

describe('estilo de cada tarjeta', () => {
  test('se deduce del banco y se respeta el elegido', () => {
    expect(cardStyleFor({ name: 'Azul', institution: 'BBVA', kind: 'credit' }).id).toBe(
      'bbva-azul',
    );
    expect(cardStyleFor({ name: 'RappiCard', kind: 'credit' }).id).toBe('rappicard');
    expect(
      cardStyleFor({ name: 'Azul', institution: 'BBVA', kind: 'credit', cardStyle: 'bbva-oro' }).id,
    ).toBe('bbva-oro');
    expect(cardStyleFor({ name: 'Cartera', kind: 'cash' }).id).toBe('efectivo');
    expect(cardStyleFor({ name: 'Banco X', kind: 'debit' }).id).toBe('generica');
  });

  test('los identificadores no se repiten', () => {
    expect(new Set(CARD_STYLES.map((style) => style.id)).size).toBe(CARD_STYLES.length);
  });
});
