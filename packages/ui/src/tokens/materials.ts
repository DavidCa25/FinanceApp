import type { ColorRoles } from './colors';
import type { ColorScheme } from './scheme';

/**
 * Estilo visual de la app. Los componentes no saben cuál está activo: leen los materiales.
 * - `premium`: superficies opacas en tinta y verde brote, bordes finos y esquinas firmes.
 * - `glass`: cristal translúcido con desenfoque del fondo, brillo en el borde y formas de píldora.
 */
export type VisualStyle = 'premium' | 'glass';

/** Cómo se presenta una lista larga de opciones al tocar un selector. */
export type PickerPresentation = 'menu' | 'sheet';

/**
 * Distribución de los patrones de captura. Las pantallas siempre componen lo mismo;
 * cada patrón decide cómo acomodarse según estos valores.
 */
export interface LayoutRoles {
  /** `titled`: ✕ a la izquierda, título centrado y controles debajo. `toolbar`: ✕ y controles en la misma barra, sin título. */
  readonly header: 'titled' | 'toolbar';
  /** `inline`: etiqueta gris a la izquierda y valor a la derecha. `stacked`: ícono, etiqueta pequeña arriba y valor en negritas abajo. */
  readonly row: 'inline' | 'stacked';
  /** `plain`: el monto completo. `split`: signo de pesos pequeño en gris y la cifra grande. */
  readonly amount: 'plain' | 'split';
}

export interface MaterialRoles {
  /** Fondo de la pantalla. */
  readonly background: string;
  /** Luces difusas detrás del cristal (solo en `glass`); `null` = fondo liso. */
  readonly backdrop: readonly string[] | null;
  /** Tarjetas, listas agrupadas y paneles. */
  readonly fill: string;
  /** Controles dentro de una tarjeta (campos, pistas de segmentado). */
  readonly fillRaised: string;
  /** Borde fino de superficies y controles. */
  readonly stroke: string;
  /** Brillo en el borde superior del cristal; `null` = sin brillo. */
  readonly highlight: string | null;
  /** Desenfoque del fondo en px (0 = superficie opaca). */
  readonly blur: number;
  /** Opción elegida en un segmentado y su texto. */
  readonly selected: string;
  readonly onSelected: string;
  /** Botón principal (puede ser translúcido en `glass`). */
  readonly primary: string;
  /** Tecla del teclado numérico. */
  readonly key: string;
  /** Velo detrás de menús y hojas. */
  readonly scrim: string;
  /** Fondo de menús desplegables y hojas. */
  readonly popover: string;
  /** Barra de pestañas flotante: fondo y color de sus íconos. */
  readonly bar: {
    readonly fill: string;
    readonly icon: keyof Pick<ColorRoles, 'onEmphasis' | 'textSecondary'>;
    readonly iconActive: keyof Pick<ColorRoles, 'accent' | 'textPrimary'>;
  };
  readonly radius: {
    readonly button: number;
    readonly control: number;
    readonly card: number;
  };
  readonly picker: PickerPresentation;
  readonly layout: LayoutRoles;
}

const PILL = 999;
const GLASS_BLUR = 30;

const PREMIUM_LAYOUT: LayoutRoles = { header: 'toolbar', row: 'stacked', amount: 'split' };
const GLASS_LAYOUT: LayoutRoles = { header: 'titled', row: 'inline', amount: 'plain' };

const PREMIUM: Readonly<Record<ColorScheme, MaterialRoles>> = {
  dark: {
    background: '#0B0C0F',
    backdrop: null,
    fill: '#16181D',
    fillRaised: '#0B0C0F',
    stroke: '#262A31',
    highlight: null,
    blur: 0,
    selected: '#F2F3F5',
    onSelected: '#0F1115',
    primary: '#C8F65A',
    key: '#121418',
    scrim: 'rgba(0,0,0,0.6)',
    popover: '#16181D',
    bar: { fill: '#16181D', icon: 'onEmphasis', iconActive: 'accent' },
    radius: { button: 18, control: 14, card: 20 },
    picker: 'sheet',
    layout: PREMIUM_LAYOUT,
  },
  light: {
    background: '#F2F3F5',
    backdrop: null,
    fill: '#FFFFFF',
    fillRaised: '#F2F3F5',
    stroke: '#E3E5E9',
    highlight: null,
    blur: 0,
    selected: '#0F1115',
    onSelected: '#F2F3F5',
    primary: '#C8F65A',
    key: '#FFFFFF',
    scrim: 'rgba(15,17,21,0.4)',
    popover: '#FFFFFF',
    bar: { fill: '#0F1115', icon: 'onEmphasis', iconActive: 'accent' },
    radius: { button: 18, control: 14, card: 20 },
    picker: 'sheet',
    layout: PREMIUM_LAYOUT,
  },
};

const GLASS: Readonly<Record<ColorScheme, MaterialRoles>> = {
  dark: {
    background: '#07080A',
    backdrop: ['rgba(200,246,90,0.26)', 'rgba(92,140,255,0.24)'],
    fill: 'rgba(255,255,255,0.07)',
    fillRaised: 'rgba(255,255,255,0.08)',
    stroke: 'rgba(255,255,255,0.12)',
    highlight: 'rgba(255,255,255,0.22)',
    blur: GLASS_BLUR,
    selected: 'rgba(255,255,255,0.20)',
    onSelected: '#FFFFFF',
    primary: 'rgba(200,246,90,0.88)',
    key: 'transparent',
    scrim: 'rgba(0,0,0,0.3)',
    popover: 'rgba(40,42,48,0.78)',
    bar: { fill: 'rgba(40,42,48,0.62)', icon: 'textSecondary', iconActive: 'accent' },
    radius: { button: PILL, control: 16, card: 22 },
    picker: 'menu',
    layout: GLASS_LAYOUT,
  },
  light: {
    background: '#ECEEF2',
    backdrop: ['rgba(200,246,90,0.45)', 'rgba(92,140,255,0.28)'],
    fill: 'rgba(255,255,255,0.55)',
    fillRaised: 'rgba(255,255,255,0.65)',
    stroke: 'rgba(15,17,21,0.08)',
    highlight: 'rgba(255,255,255,0.9)',
    blur: GLASS_BLUR,
    selected: 'rgba(255,255,255,0.95)',
    onSelected: '#0F1115',
    primary: 'rgba(200,246,90,0.92)',
    key: 'transparent',
    scrim: 'rgba(15,17,21,0.15)',
    popover: 'rgba(255,255,255,0.78)',
    bar: { fill: 'rgba(255,255,255,0.7)', icon: 'textSecondary', iconActive: 'textPrimary' },
    radius: { button: PILL, control: 16, card: 22 },
    picker: 'menu',
    layout: GLASS_LAYOUT,
  },
};

export const MATERIALS: Readonly<
  Record<VisualStyle, Readonly<Record<ColorScheme, MaterialRoles>>>
> = { premium: PREMIUM, glass: GLASS };
