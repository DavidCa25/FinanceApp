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
