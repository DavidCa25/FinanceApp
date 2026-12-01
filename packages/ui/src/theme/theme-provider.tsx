import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import {
  DEFAULT_VISUAL_STYLE,
  resolveScheme,
  type Theme,
  type ThemePreference,
  themeFor,
  type VisualStyle,
} from './theme';

interface ThemeContextValue {
  readonly theme: Theme;
  readonly preference: ThemePreference;
  readonly setPreference: (preference: ThemePreference) => void;
  readonly visualStyle: VisualStyle;
  readonly setVisualStyle: (style: VisualStyle) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface ThemeProviderProps {
  readonly children: ReactNode;
  readonly initialPreference?: ThemePreference;
  readonly initialVisualStyle?: VisualStyle;
  /** Para que la app guarde las preferencias donde quiera (el design system no persiste nada). */
  readonly onPreferenceChange?: (preference: ThemePreference) => void;
  readonly onVisualStyleChange?: (style: VisualStyle) => void;
}

export function ThemeProvider({
  children,
  initialPreference = 'system',
  initialVisualStyle = DEFAULT_VISUAL_STYLE,
  onPreferenceChange,
  onVisualStyleChange,
}: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>(initialPreference);
  const [visualStyle, setVisualStyleState] = useState<VisualStyle>(initialVisualStyle);

  const setPreference = useCallback(
    (next: ThemePreference) => {
      setPreferenceState(next);
      onPreferenceChange?.(next);
    },
    [onPreferenceChange],
  );
  const setVisualStyle = useCallback(
    (next: VisualStyle) => {
      setVisualStyleState(next);
      onVisualStyleChange?.(next);
    },
    [onVisualStyleChange],
  );

  const value = useMemo<ThemeContextValue>(() => {
    const system = systemScheme === 'dark' || systemScheme === 'light' ? systemScheme : null;
    return {
      theme: themeFor(visualStyle, resolveScheme(preference, system)),
      preference,
      setPreference,
      visualStyle,
      setVisualStyle,
    };
  }, [preference, setPreference, systemScheme, visualStyle, setVisualStyle]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

const useThemeContext = (): ThemeContextValue => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme debe usarse dentro de <ThemeProvider>.');
  return context;
};

export const useTheme = (): Theme => useThemeContext().theme;

export const useThemePreference = () => {
  const { preference, setPreference } = useThemeContext();
  return { preference, setPreference };
};

/** Estilo visual elegido (Premium o Cristal) y cómo cambiarlo. */
export const useVisualStyle = () => {
  const { visualStyle, setVisualStyle } = useThemeContext();
  return { visualStyle, setVisualStyle };
};

/** Crea estilos que dependen del tema y solo se recalculan cuando el tema cambia. */
export const useThemedStyles = <Styles,>(factory: (theme: Theme) => Styles): Styles => {
  const theme = useTheme();
  return useMemo(() => factory(theme), [factory, theme]);
};
