const CENTS_PER_UNIT = 100;

const formatterFor = (withCents: boolean) =>
  new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: withCents ? 2 : 0,
    maximumFractionDigits: withCents ? 2 : 0,
  });

const wholeFormatter = formatterFor(false);
const centsFormatter = formatterFor(true);

/** «$1,184» o «$1,184.50». Solo muestra centavos cuando los hay (o si se pide). */
export const formatCurrency = (
  cents: number,
  options: { alwaysShowCents?: boolean } = {},
): string => {
  const hasCents = cents % CENTS_PER_UNIT !== 0;
  const formatter = options.alwaysShowCents || hasCents ? centsFormatter : wholeFormatter;
  return formatter.format(cents / CENTS_PER_UNIT);
};

export interface CurrencyParts {
  /** Signo y símbolo antes de la cifra: «$» o «-$». */
  readonly symbol: string;
  /** La cifra con separadores: «1,184.50». */
  readonly digits: string;
}

const LEADING_SYMBOL = /^(\D*)(.*)$/;

/** Separa el signo de pesos de la cifra para dibujarlos con tamaños distintos. */
export const splitCurrency = (formatted: string): CurrencyParts => {
  const match = LEADING_SYMBOL.exec(formatted);
  return { symbol: match?.[1] ?? '', digits: match?.[2] ?? formatted };
};
