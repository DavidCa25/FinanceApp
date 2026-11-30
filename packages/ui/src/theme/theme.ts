import { type ColorRoles, darkColors, lightColors } from '../tokens/colors';
import { radii, spacing, typography } from '../tokens/scale';

export type ColorScheme = 'light' | 'dark';
/** Preferencia del usuario: seguir al sistema o fijar un tema. */
export type ThemePreference = ColorScheme | 'system';

export interface Theme {
  readonly scheme: ColorScheme;
  readonly colors: ColorRoles;
  readonly spacing: typeof spacing;
  readonly radii: typeof radii;
  readonly typography: typeof typography;
}

const buildTheme = (scheme: ColorScheme): Theme => ({
  scheme,
  colors: scheme === 'dark' ? darkColors : lightColors,
  spacing,
  radii,
  typography,
});

export const themes: Readonly<Record<ColorScheme, Theme>> = {
  light: buildTheme('light'),
  dark: buildTheme('dark'),
};

export const resolveScheme = (
  preference: ThemePreference,
  system: ColorScheme | null,
): ColorScheme => (preference === 'system' ? (system ?? 'light') : preference);
