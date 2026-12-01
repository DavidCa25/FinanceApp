import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from '../components/icon-button';
import { Stack } from '../primitives/stack';
import { Text } from '../primitives/text';
import { useTheme } from '../theme';
import { minTouchTarget } from '../tokens/scale';

export interface EntryHeaderProps {
  /** Título de la captura («Nuevo movimiento»). */
  readonly title: string;
  readonly onClose: () => void;
  readonly closeLabel: string;
  /** Control principal de la captura, normalmente un segmentado (Gasto/Ingreso/Transferencia). */
  readonly children?: ReactNode;
}

const styles = StyleSheet.create({
  balance: { width: minTouchTarget },
  fill: { flex: 1, minWidth: 0 },
});

/**
 * Encabezado de una pantalla de captura. Según `theme.materials.layout.header`:
 * - `titled` (Cristal): ✕ circular a la izquierda, título centrado y el control debajo a todo lo ancho.
 * - `toolbar` (Premium): ✕ y el control en la misma barra, sin título (el control ya dice qué se captura).
 */
export function EntryHeader({ title, onClose, closeLabel, children }: EntryHeaderProps) {
  const { materials } = useTheme();
  const close = <IconButton icon="close" accessibilityLabel={closeLabel} onPress={onClose} />;

  if (materials.layout.header === 'toolbar') {
    return (
      <Stack direction="row" align="center" gap="sm">
        {close}
        <View style={styles.fill}>{children}</View>
      </Stack>
    );
  }

  return (
    <Stack gap="sm">
      <Stack direction="row" align="center" gap="sm">
        {close}
        <View style={styles.fill}>
          <Text variant="bodyStrong" align="center" accessibilityRole="header" numberOfLines={1}>
            {title}
          </Text>
        </View>
        <View style={styles.balance} />
      </Stack>
      {children}
    </Stack>
  );
}
