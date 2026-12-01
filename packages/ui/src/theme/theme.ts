import { type ColorRoles, darkColors, lightColors } from '../tokens/colors';
import { MATERIALS, type MaterialRoles, type VisualStyle } from '../tokens/materials';
import { radii, spacing, typography } from '../tokens/scale';
import type { ColorScheme } from '../tokens/scheme';

export type {
  LayoutRoles,
  MaterialRoles,
  PickerPresentation,
  VisualStyle,
} from '../tokens/materials';
export type { ColorScheme } from '../tokens/scheme';

/** Preferencia del usuario: seguir al sistema o fijar un tema. */
export type ThemePreference = ColorScheme | 'system';

export interface Theme {
  readonly scheme: ColorScheme;
  readonly style: VisualStyle;
  readonly colors: ColorRoles;
  readonly materials: MaterialRoles;
  readonly spacing: typeof spacing;
  readonly radii: typeof radii;
  readonly typography: typeof typography;
}

export const VISUAL_STYLES: readonly VisualStyle[] = ['premium', 'glass'];
export const DEFAULT_VISUAL_STYLE: VisualStyle = 'premium';

const buildTheme = (scheme: ColorScheme, style: VisualStyle): Theme => {
  const materials = MATERIALS[style][scheme];
  const base = scheme === 'dark' ? darkColors : lightColors;
  return {
    scheme,
    style,
    // El fondo y el texto sobre la opción elegida dependen del material.
    colors: { ...base, background: materials.background, onSelected: materials.onSelected },
    materials,
    spacing,
    radii,
    typography,
  };
};

const themeKey = (style: VisualStyle, scheme: ColorScheme) => `${style}-${scheme}` as const;

const ALL_THEMES = new Map<string, Theme>(
  VISUAL_STYLES.flatMap((style) =>
    (['light', 'dark'] as const).map((scheme) => [
      themeKey(style, scheme),
      buildTheme(scheme, style),
    ]),
  ),
);

/** El tema de un estilo y un esquema (se construyen una vez). */
export const themeFor = (style: VisualStyle, scheme: ColorScheme): Theme => {
  const theme = ALL_THEMES.get(themeKey(style, scheme));
  if (!theme) throw new Error(`Tema desconocido: ${style}/${scheme}`);
  return theme;
};

/** Temas del estilo por defecto (compatibilidad con quien solo elige claro u oscuro). */
export const themes: Readonly<Record<ColorScheme, Theme>> = {
  light: themeFor(DEFAULT_VISUAL_STYLE, 'light'),
  dark: themeFor(DEFAULT_VISUAL_STYLE, 'dark'),
};

export const resolveScheme = (
  preference: ThemePreference,
  system: ColorScheme | null,
): ColorScheme => (preference === 'system' ? (system ?? 'light') : preference);

export const isVisualStyle = (value: string | null): value is VisualStyle =>
  value !== null && (VISUAL_STYLES as readonly string[]).includes(value);
