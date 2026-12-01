import { fieldOfWord, marksFrom, toggleWord, wordsOf } from './teach-selection';

describe('marcar un aviso tocando palabras', () => {
  const words = wordsOf('Plata. Pagaste $1,250.00 en LIVERPOOL INSURGENTES, con tu tarjeta •4321');

  test('marca monto, comercio de varias palabras y tarjeta', () => {
    let selection = toggleWord({}, 'amount', 2);
    selection = toggleWord(selection, 'merchant', 4);
    selection = toggleWord(selection, 'merchant', 5);
    selection = toggleWord(selection, 'last4', 9);
    expect(marksFrom(words, selection)).toEqual({
      amount: '$1,250.00',
      merchant: 'LIVERPOOL INSURGENTES',
      last4: '4321',
    });
    expect(fieldOfWord(selection, 5)).toBe('merchant');
  });

  test('tocar de nuevo quita la marca; una palabra solo es de un dato', () => {
    const marked = toggleWord({}, 'merchant', 4);
    expect(toggleWord(marked, 'merchant', 4)).toEqual({});
    expect(toggleWord(marked, 'amount', 4)).toEqual({ amount: { start: 4, end: 4 } });
  });

  test('sin monto no hay formato que aprender', () => {
    expect(marksFrom(words, toggleWord({}, 'merchant', 4))).toBeNull();
  });
});
