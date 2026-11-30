import { describe, expect, it } from 'vitest';
import { applyKeypadKey, type KeypadKey } from './keypad-input';

const type = (keys: KeypadKey[]) => keys.reduce(applyKeypadKey, '');

describe('applyKeypadKey', () => {
  it('escribe montos con hasta dos decimales', () => {
    expect(type(['3', '5', '0'])).toBe('350');
    expect(type(['1', '.', '5', '0', '9'])).toBe('1.50');
    expect(type(['.', '5'])).toBe('0.5');
  });

  it('no acepta ceros a la izquierda ni dos puntos', () => {
    expect(type(['0', '0', '7'])).toBe('7');
    expect(type(['2', '.', '.', '1'])).toBe('2.1');
  });

  it('borra y limita a 8 dígitos enteros', () => {
    expect(type(['4', '2', 'delete'])).toBe('4');
    expect(type(['1', '2', '3', '4', '5', '6', '7', '8', '9'])).toBe('12345678');
  });
});
