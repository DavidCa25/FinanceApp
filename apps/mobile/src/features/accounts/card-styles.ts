import type { Account } from '@nido/application';
import type { CardPalette } from '@nido/ui';

/** Estilo ilustrado de una tarjeta: colores inspirados en su banco (sin logotipos). */
export interface CardStyle {
  readonly id: string;
  readonly bank: string;
  readonly label: string;
  readonly palette: CardPalette;
}

const WHITE = '#FFFFFF';
const INK = '#0F1115';

const CASH_STYLE: CardStyle = {
  id: 'efectivo',
  bank: 'Efectivo',
  label: 'Efectivo',
  palette: { from: '#2F5D1E', to: '#6FA84A', text: WHITE },
};
const GENERIC_STYLE: CardStyle = {
  id: 'generica',
  bank: 'Tarjeta',
  label: 'Neutra',
  palette: { from: '#1F232A', to: '#3A3F48', text: WHITE },
};

export const CARD_STYLES: readonly CardStyle[] = [
  {
    id: 'bbva-azul',
    bank: 'BBVA',
    label: 'BBVA Azul',
    palette: { from: '#072146', to: '#1464A5', text: WHITE },
  },
  {
    id: 'bbva-oro',
    bank: 'BBVA',
    label: 'BBVA Oro',
    palette: { from: '#7A5C22', to: '#D4B26A', text: INK },
  },
  {
    id: 'bbva-platino',
    bank: 'BBVA',
    label: 'BBVA Platino',
    palette: { from: '#3E434A', to: '#A7ADB4', text: WHITE },
  },
  {
    id: 'banamex',
    bank: 'Banamex',
    label: 'Banamex',
    palette: { from: '#002D72', to: '#0061A8', text: WHITE },
  },
  {
    id: 'banamex-oro',
    bank: 'Banamex',
    label: 'Banamex Oro',
    palette: { from: '#8A6A24', to: '#E0C27A', text: INK },
  },
  {
    id: 'stori',
    bank: 'Stori',
    label: 'Stori',
    palette: { from: '#2E1458', to: '#7E4BD6', text: WHITE },
  },
  {
    id: 'plata',
    bank: 'Plata',
    label: 'Plata',
    palette: { from: '#8E98A3', to: '#E4E8EC', text: INK },
  },
  {
    id: 'rappicard',
    bank: 'RappiCard',
    label: 'RappiCard',
    palette: { from: '#E8361A', to: '#FF7A59', text: WHITE },
  },
  {
    id: 'rappicard-negra',
    bank: 'RappiCard',
    label: 'RappiCard Negra',
    palette: { from: '#111111', to: '#3A3A3A', text: WHITE },
  },
  {
    id: 'invex',
    bank: 'Invex',
    label: 'Invex',
    palette: { from: '#0B1F3A', to: '#2E4A7A', text: WHITE },
  },
  {
    id: 'paypal',
    bank: 'PayPal',
    label: 'PayPal',
    palette: { from: '#003087', to: '#009CDE', text: WHITE },
  },
  { id: 'nu', bank: 'Nu', label: 'Nu', palette: { from: '#4A0A8C', to: '#820AD1', text: WHITE } },
  CASH_STYLE,
  GENERIC_STYLE,
];

const BANK_KEYWORDS: ReadonlyArray<[RegExp, string]> = [
  [/bbva|bancomer/i, 'bbva-azul'],
  [/banamex|citi/i, 'banamex'],
  [/stori/i, 'stori'],
  [/plata/i, 'plata'],
  [/rappi/i, 'rappicard'],
  [/invex/i, 'invex'],
  [/paypal/i, 'paypal'],
  [/\bnu\b|nubank/i, 'nu'],
];

export const cardStyleById = (id: string): CardStyle | undefined =>
  CARD_STYLES.find((style) => style.id === id);

/** El estilo elegido; si no hay, el de su banco; si no se reconoce el banco, uno neutro. */
export const cardStyleFor = (
  account: Pick<Account, 'cardStyle' | 'institution' | 'name' | 'kind'>,
): CardStyle => {
  const chosen = account.cardStyle ? cardStyleById(account.cardStyle) : undefined;
  if (chosen) return chosen;
  if (account.kind === 'cash') return CASH_STYLE;
  const text = `${account.institution ?? ''} ${account.name}`;
  const detected = BANK_KEYWORDS.find(([pattern]) => pattern.test(text))?.[1];
  return (detected ? cardStyleById(detected) : undefined) ?? GENERIC_STYLE;
};
