import { type DomainError, domainError } from '../shared/domain-error';
import { err, type Result } from '../shared/result';
import { Money } from './money';

export type ParseMoneyError = DomainError<'MONEY_TEXT_INVALID'>;

const DECIMAL_PLACES = 2;
const NON_NUMERIC = /[^0-9.,-]/g;

const invalid = (text: string): ParseMoneyError =>
  domainError('MONEY_TEXT_INVALID', `No se entiende el monto «${text}».`);

/**
 * Decide qué símbolo es el separador decimal. Acepta formatos de México y de otros países:
 * «$1,184.50», «MX$1 184,50», «1184.5», «1,184».
 */
const normalizeDecimal = (digits: string): string => {
  const lastComma = digits.lastIndexOf(',');
  const lastDot = digits.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) {
    const decimal = lastComma > lastDot ? ',' : '.';
    const thousands = decimal === ',' ? '.' : ',';
    return digits.split(thousands).join('').replace(decimal, '.');
  }
  if (lastComma >= 0) {
    const decimals = digits.length - lastComma - 1;
    const isDecimalComma =
      decimals > 0 && decimals <= DECIMAL_PLACES && digits.indexOf(',') === lastComma;
    return isDecimalComma ? digits.replace(',', '.') : digits.split(',').join('');
  }
  return digits;
};

/** Convierte un monto escrito como texto (ej. lo que manda el atajo de Apple Pay) a `Money`. */
export const parseMoneyText = (text: string): Result<Money, ParseMoneyError> => {
  const trimmed = text.trim();
  const isParenthesizedNegative = /^\(.*\)$/.test(trimmed);
  const digits = trimmed.replace(NON_NUMERIC, '');
  if (!/[0-9]/.test(digits)) return err(invalid(text));

  const normalized = normalizeDecimal(digits);
  if (!/^-?[0-9]+(\.[0-9]+)?$/.test(normalized)) return err(invalid(text));

  const value = Number.parseFloat(normalized) * (isParenthesizedNegative ? -1 : 1);
  const money = Money.fromPesos(value);
  return money.ok ? money : err(invalid(text));
};
