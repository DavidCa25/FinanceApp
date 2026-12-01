import { type ThemePreference, ThemeProvider, useTheme, type VisualStyle } from '@nido/ui';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider } from '@/features/auth';
import { ContainerProvider } from './container-context';
import { themePreferenceStorage } from './theme-preference-storage';
import { visualStyleStorage } from './visual-style-storage';

interface StoredAppearance {
  readonly preference: ThemePreference;
  readonly visualStyle: VisualStyle;
}

function ThemedStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />;
}

/** Envuelve la app con dependencias, tema y sesión. Espera el tema y el estilo guardados. */
export function AppProviders({ children }: { readonly children: ReactNode }) {
  const [appearance, setAppearance] = useState<StoredAppearance | null>(null);

  useEffect(() => {
    Promise.all([themePreferenceStorage.load(), visualStyleStorage.load()]).then(
      ([preference, visualStyle]) => setAppearance({ preference, visualStyle }),
    );
  }, []);

  if (!appearance) return null;

  return (
    <SafeAreaProvider>
      <ContainerProvider>
        <ThemeProvider
          initialPreference={appearance.preference}
          initialVisualStyle={appearance.visualStyle}
          onPreferenceChange={themePreferenceStorage.save}
          onVisualStyleChange={visualStyleStorage.save}
        >
          <ThemedStatusBar />
          <SessionProvider>{children}</SessionProvider>
        </ThemeProvider>
      </ContainerProvider>
    </SafeAreaProvider>
  );
}
