/** Lógica pura del teclado numérico (sin React), para poder probarla aislada. */
export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | 'delete';

const MAX_INTEGER_DIGITS = 8;
const MAX_DECIMALS = 2;

/** Aplica una tecla al texto del monto respetando máximo de dígitos y 2 decimales. */
export const applyKeypadKey = (current: string, key: KeypadKey): string => {
  if (key === 'delete') return current.slice(0, -1);
  if (key === '.') return current.includes('.') ? current : `${current || '0'}.`;
  const [integer = '', decimals] = current.split('.');
  if (decimals !== undefined) return decimals.length >= MAX_DECIMALS ? current : current + key;
  if (integer.length >= MAX_INTEGER_DIGITS) return current;
  return integer === '0' ? key : current + key;
};
