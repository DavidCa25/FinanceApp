import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { resolveScheme, type Theme, type ThemePreference, themes } from './theme';

interface ThemeContextValue {
  readonly theme: Theme;
  readonly preference: ThemePreference;
  readonly setPreference: (preference: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface ThemeProviderProps {
  readonly children: ReactNode;
  readonly initialPreference?: ThemePreference;
  /** Para que la app guarde la preferencia donde quiera (el design system no persiste nada). */
  readonly onPreferenceChange?: (preference: ThemePreference) => void;
}

export function ThemeProvider({
  children,
  initialPreference = 'system',
  onPreferenceChange,
}: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>(initialPreference);

  const setPreference = useCallback(
    (next: ThemePreference) => {
      setPreferenceState(next);
      onPreferenceChange?.(next);
    },
    [onPreferenceChange],
  );

  const value = useMemo<ThemeContextValue>(() => {
    const system = systemScheme === 'dark' || systemScheme === 'light' ? systemScheme : null;
    return { theme: themes[resolveScheme(preference, system)], preference, setPreference };
  }, [preference, setPreference, systemScheme]);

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

/** Crea estilos que dependen del tema y solo se recalculan cuando el tema cambia. */
export const useThemedStyles = <Styles,>(factory: (theme: Theme) => Styles): Styles => {
  const theme = useTheme();
  return useMemo(() => factory(theme), [factory, theme]);
};
