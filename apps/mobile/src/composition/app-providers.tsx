import { type ThemePreference, ThemeProvider, useTheme } from '@nido/ui';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider } from '@/features/auth';
import { ContainerProvider } from './container-context';
import { themePreferenceStorage } from './theme-preference-storage';

function ThemedStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />;
}

/** Envuelve la app con dependencias, tema y sesión. Espera la preferencia de tema guardada. */
export function AppProviders({ children }: { readonly children: ReactNode }) {
  const [initialPreference, setInitialPreference] = useState<ThemePreference | null>(null);

  useEffect(() => {
    themePreferenceStorage.load().then(setInitialPreference);
  }, []);

  if (!initialPreference) return null;

  return (
    <SafeAreaProvider>
      <ContainerProvider>
        <ThemeProvider
          initialPreference={initialPreference}
          onPreferenceChange={themePreferenceStorage.save}
        >
          <ThemedStatusBar />
          <SessionProvider>{children}</SessionProvider>
        </ThemeProvider>
      </ContainerProvider>
    </SafeAreaProvider>
  );
}
