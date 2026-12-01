/** Escala de espacios en múltiplos de 4 px. */
export const spacing = {
  none: 0,
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;
export type SpacingToken = keyof typeof spacing;

export const radii = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 24,
  xxl: 28,
  pill: 999,
} as const;
export type RadiusToken = keyof typeof radii;

/** Objetivo táctil mínimo recomendado (accesibilidad). */
export const minTouchTarget = 44;

export const fontFamilies = {
  display: 'SpaceGrotesk_700Bold',
  displayMedium: 'SpaceGrotesk_500Medium',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemibold: 'Inter_600SemiBold',
} as const;

export const typography = {
  /** Monto que se está capturando: la cifra protagonista de la pantalla. */
  amount: { fontFamily: fontFamilies.display, fontSize: 60, lineHeight: 64, letterSpacing: -2 },
  /** Signo de pesos junto al monto, cuando el estilo lo separa. */
  amountSymbol: {
    fontFamily: fontFamilies.display,
    fontSize: 28,
    lineHeight: 40,
    letterSpacing: 0,
  },
  hero: { fontFamily: fontFamilies.display, fontSize: 44, lineHeight: 48, letterSpacing: -1.5 },
  title: { fontFamily: fontFamilies.display, fontSize: 30, lineHeight: 36, letterSpacing: -1 },
  heading: { fontFamily: fontFamilies.display, fontSize: 18, lineHeight: 24, letterSpacing: 0 },
  body: { fontFamily: fontFamilies.body, fontSize: 15, lineHeight: 22, letterSpacing: 0 },
  bodyStrong: {
    fontFamily: fontFamilies.bodySemibold,
    fontSize: 15,
    lineHeight: 22,
    letterSpacing: 0,
  },
  /** Texto de controles compactos (segmentados): cabe «Transferencia» en un iPhone. */
  control: {
    fontFamily: fontFamilies.bodySemibold,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0,
  },
  caption: { fontFamily: fontFamilies.body, fontSize: 12, lineHeight: 16, letterSpacing: 0 },
  label: { fontFamily: fontFamilies.bodySemibold, fontSize: 12, lineHeight: 16, letterSpacing: 1 },
} as const;
export type TypographyVariant = keyof typeof typography;
