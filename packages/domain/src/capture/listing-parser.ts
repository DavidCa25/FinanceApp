import { CalendarDate } from '../calendar/calendar-date';
import type { Money } from '../money/money';
import { parseMoneyText } from '../money/parse-money-text';
import type { ChargeKind } from './message-template';

/** Un movimiento leído de una lista (captura de pantalla de la app del banco o estado de cuenta). */
export interface ListedCharge {
  readonly merchant: string;
  readonly amount: Money;
  readonly occurredOn: CalendarDate | null;
  readonly kind: ChargeKind;
}

const MONTHS: Readonly<Record<string, number>> = {
  ene: 1,
  feb: 2,
  mar: 3,
  abr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  ago: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dic: 12,
};
const TWO_DIGIT_YEAR_BASE = 2000;
const TWO_DIGITS = 2;

const AMOUNT_IN_LINE =
  /([+\-−])?\s?(?:MXN\s?)?\$\s?([0-9][0-9.,]*\.[0-9]{2}|[0-9][0-9,]*)(?:\s?MXN)?/;
const NUMERIC_DATE = /\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/;
const ISO_DATE = /\b(\d{4})-(\d{2})-(\d{2})\b/;
const TEXT_DATE =
  /\b(\d{1,2})\s(?:de\s)?(ene|feb|mar|abr|may|jun|jul|ago|sept?|oct|nov|dic)[a-z]*\.?(?:\s(?:de\s)?(\d{4}))?/i;
/** Renglones que no son movimientos: saldos, totales, encabezados. */
const NOT_A_CHARGE =
  /saldo|total|l[ií]mite|disponible|pago m[ií]nimo|pago para no generar|fecha de corte|subtotal|iva\b/i;
const INCOMING = /dep[oó]sito|devoluci[oó]n|reembolso|bonificaci[oó]n|cashback/i;
/** Pagos a la tarjeta y retiros: dinero que se mueve entre sus cuentas, no gasto. */
const TRANSFER_LINE =
  /pago recibido|su pago|gracias por tu pago|pago a (?:tu |la )?tarjeta|abono a (?:tu |la )?tarjeta|retiro (?:en |de )?(?:cajero|efectivo)|traspaso/i;
/** Renglón de meses sin intereses: «COMPRA LIVERPOOL 03/12», «PANTALLA 3 DE 12 MSI». */
export const INSTALLMENT_LINE = /\b(\d{1,2})\s*(?:de|\/)\s*(\d{1,2})\b(?=[^\d]*(?:msi|meses|\$))/i;

const MAX_INSTALLMENT_MONTHS = 48;
/** «03/11» también es una fecha: solo cuenta como MSI si el renglón lo dice («MSI», «meses», «3 de 12»). */
const INSTALLMENT_MARKER = /msi|meses|\b\d{1,2}\s+de\s+\d{1,2}\b/i;

const isInstallmentLine = (line: string): boolean => {
  const match = INSTALLMENT_LINE.exec(line);
  if (!match || !INSTALLMENT_MARKER.test(line)) return false;
  const paid = Number(match[1]);
  const total = Number(match[2]);
  return paid >= 1 && total >= 2 && paid <= total && total <= MAX_INSTALLMENT_MONTHS;
};

export interface DetectedInstallment {
  readonly description: string;
  readonly monthlyPayment: Money;
  readonly paymentNumber: number;
  readonly months: number;
}

/** MSI que aparecen en un estado de cuenta: «PANTALLA SAMSUNG 03/12 $1,000.00». */
export const detectInstallments = (text: string): DetectedInstallment[] =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(isInstallmentLine)
    .flatMap((line) => {
      const match = INSTALLMENT_LINE.exec(line);
      const amountMatch = AMOUNT_IN_LINE.exec(line);
      const amount = amountMatch?.[2] ? parseMoneyText(amountMatch[2]) : null;
      if (!match || !amount?.ok || amount.value.isZero()) return [];
      const description = cleanMerchant(
        line.replace(INSTALLMENT_LINE, ' ').replace(/msi|meses sin intereses/gi, ' '),
      );
      return [
        {
          description: description || 'Compra a meses',
          monthlyPayment: amount.value,
          paymentNumber: Number(match[1]),
          months: Number(match[2]),
        },
      ];
    });

const safeDate = (year: number, month: number, day: number): CalendarDate | null => {
  if (!Number.isInteger(year) || month < 1 || month > 12 || day < 1) return null;
  return day <= CalendarDate.lastDayOfMonth(year, month).day
    ? CalendarDate.of(year, month, day)
    : null;
};

const fullYear = (raw: string | undefined, fallback: number): number =>
  raw ? Number(raw) + (raw.length === TWO_DIGITS ? TWO_DIGIT_YEAR_BASE : 0) : fallback;

/** Fecha escrita en un renglón: 2026-10-17, 17/10/26, 17/10 o «17 oct». */
export const findDateInText = (text: string, referenceYear: number): CalendarDate | null => {
  const iso = ISO_DATE.exec(text);
  if (iso) return safeDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const numeric = NUMERIC_DATE.exec(text);
  if (numeric)
    return safeDate(fullYear(numeric[3], referenceYear), Number(numeric[2]), Number(numeric[1]));
  const written = TEXT_DATE.exec(text);
  const month = written?.[2] ? MONTHS[written[2].toLowerCase()] : undefined;
  return written && month
    ? safeDate(fullYear(written[3], referenceYear), month, Number(written[1]))
    : null;
};

const cleanMerchant = (line: string): string =>
  line
    .replace(AMOUNT_IN_LINE, ' ')
    .replace(ISO_DATE, ' ')
    .replace(NUMERIC_DATE, ' ')
    .replace(TEXT_DATE, ' ')
    .replace(/\b\d{1,2}:\d{2}(?:\s?[ap]\.?\s?m\.?)?/gi, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–•·|]+|[\s\-–•·|]+$/g, '')
    .trim();

/**
 * Lee movimientos de un texto con forma de lista (OCR de una captura, texto de un estado de
 * cuenta). Cada monto es un movimiento; el comercio está en el mismo renglón o en el anterior.
 */
export const parseChargeListing = (text: string, referenceYear: number): ListedCharge[] => {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const charges: ListedCharge[] = [];
  let lastDate: CalendarDate | null = null;
  let previousText = '';

  for (const line of lines) {
    const date = findDateInText(line, referenceYear);
    if (date) lastDate = date;
    const amountMatch = AMOUNT_IN_LINE.exec(line);
    const amount = amountMatch?.[2] ? parseMoneyText(amountMatch[2]) : null;
    const lineMerchant = cleanMerchant(line);

    if (
      !amount?.ok ||
      amount.value.isZero() ||
      NOT_A_CHARGE.test(line) ||
      isInstallmentLine(line)
    ) {
      if (lineMerchant) previousText = lineMerchant;
      continue;
    }
    const merchant = lineMerchant || previousText;
    const text = `${merchant} ${line}`;
    const kind: ChargeKind = TRANSFER_LINE.test(text)
      ? 'transfer'
      : amountMatch?.[1] === '+' || INCOMING.test(text)
        ? 'refund'
        : 'charge';
    charges.push({ merchant, amount: amount.value, occurredOn: date ?? lastDate, kind });
    previousText = '';
  }
  return charges;
};

export interface ReceiptSummary {
  readonly merchant: string;
  readonly total: Money;
  readonly occurredOn: CalendarDate | null;
}

const RECEIPT_TOTAL =
  /^(?!.*sub\s?total)(?:importe\s+)?total(?:\s+a\s+pagar|\s+mxn)?\b[^0-9]*([0-9][0-9.,]*)/im;

/** Texto de un ticket (OCR del iPhone): comercio en el primer renglón, el TOTAL y la fecha. */
export const parseReceiptText = (text: string, referenceYear: number): ReceiptSummary | null => {
  const totalMatch = RECEIPT_TOTAL.exec(text);
  const total = totalMatch?.[1] ? parseMoneyText(totalMatch[1]) : null;
  if (!total?.ok || total.value.isZero()) return null;
  const merchant =
    text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => /[a-z]{3}/i.test(line) && !/ticket|factura|rfc|bienvenid/i.test(line)) ?? '';
  return { merchant, total: total.value, occurredOn: findDateInText(text, referenceYear) };
};
