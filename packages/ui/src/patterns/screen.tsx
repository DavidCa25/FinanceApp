import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { backdropEffect } from '../primitives/material-effects';
import { type Theme, useThemedStyles } from '../theme';

export interface ScreenProps {
  readonly children: ReactNode;
  readonly scrollable?: boolean;
  readonly tone?: 'default' | 'inverse';
}

/** Ancho máximo del contenido para que la PWA se vea bien también en pantallas grandes. */
const MAX_CONTENT_WIDTH = 560;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.colors.background,
      ...backdropEffect(theme.materials),
    },
    inverse: { backgroundColor: theme.colors.inverse },
    content: {
      flexGrow: 1,
      width: '100%',
      maxWidth: MAX_CONTENT_WIDTH,
      alignSelf: 'center',
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.xl,
      gap: theme.spacing.md,
    },
  });

/** Contenedor base de cada pantalla: zona segura, fondo del tema y ancho máximo. */
export function Screen({ children, scrollable = true, tone = 'default' }: ScreenProps) {
  const styles = useThemedStyles(createStyles);
  const safeAreaStyle = [styles.safeArea, tone === 'inverse' && styles.inverse];

  return (
    <SafeAreaView style={safeAreaStyle}>
      {scrollable ? (
        <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
      ) : (
        <View style={styles.content}>{children}</View>
      )}
    </SafeAreaView>
  );
}
