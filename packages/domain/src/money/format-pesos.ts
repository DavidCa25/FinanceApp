import type { Money } from './money';

const CENTS_PER_PESO = 100;
const formatter = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

/** Texto de un monto para mensajes del dominio (avisos). La UI usa su propio formateador. */
export const formatPesos = (money: Money): string => formatter.format(money.cents / CENTS_PER_PESO);
