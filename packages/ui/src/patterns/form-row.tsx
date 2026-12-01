import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { OptionTile } from '../components/option-popover';
import { Icon } from '../primitives/icon';
import type { IconName } from '../primitives/icon-paths';
import { Text } from '../primitives/text';
import { type Theme, useTheme, useThemedStyles } from '../theme';
import { minTouchTarget } from '../tokens/scale';

const INLINE_ROW_HEIGHT = 48;
const STACKED_ROW_HEIGHT = 58;
const INLINE_LABEL_WIDTH = 96;
export const ROW_TILE = 32;
export const INLINE_TILE = 24;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {
      minHeight: Math.max(
        theme.materials.layout.row === 'inline' ? INLINE_ROW_HEIGHT : STACKED_ROW_HEIGHT,
        minTouchTarget,
      ),
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
    },
    inlineLabel: { width: INLINE_LABEL_WIDTH },
    fill: { flex: 1, minWidth: 0 },
    inlineValue: {
      flex: 1,
      minWidth: 0,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: theme.spacing.xs,
    },
    neutralTile: {
      width: ROW_TILE,
      height: ROW_TILE,
      borderRadius: theme.radii.sm,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.materials.fillRaised,
    },
  });

export interface RowIconProps {
  readonly icon: IconName;
  /** Color de la opción (categoría); sin color, cuadro neutro. */
  readonly color?: string | undefined;
}

/** Ícono a la izquierda de una fila apilada (Premium): cuadro tenue del color de la opción. */
export function RowIcon({ icon, color }: RowIconProps) {
  const styles = useThemedStyles(createStyles);
  if (color) return <OptionTile icon={icon} color={color} size={ROW_TILE} tinted />;
  return (
    <View style={styles.neutralTile}>
      <Icon name={icon} size={18} tone="textSecondary" />
    </View>
  );
}

export interface FormRowFrameProps {
  readonly label: string;
  /** El valor: texto, campo o control. */
  readonly children: ReactNode;
  /** Ícono que acompaña a la fila en la distribución apilada. */
  readonly leading?: ReactNode;
  /** Lo que va al final de la fila (chevron, interruptor…). */
  readonly trailing?: ReactNode;
  /** Debajo de la fila: error o explicación. */
  readonly footer?: ReactNode;
}

/**
 * Esqueleto de las filas de un `FormGroup`. Según `theme.materials.layout.row`:
 * - `inline` (Cristal): etiqueta gris a la izquierda y valor alineado a la derecha.
 * - `stacked` (Premium): ícono, etiqueta pequeña arriba y valor en negritas abajo.
 */
export function FormRowFrame({ label, children, leading, trailing, footer }: FormRowFrameProps) {
  const styles = useThemedStyles(createStyles);
  const { materials } = useTheme();
  const stacked = materials.layout.row === 'stacked';
  return (
    <View>
      {stacked ? (
        <View style={styles.row}>
          {leading}
          <View style={styles.fill}>
            <Text variant="caption" tone="textSecondary" numberOfLines={1}>
              {label}
            </Text>
            {children}
          </View>
          {trailing}
        </View>
      ) : (
        <View style={styles.row}>
          <Text tone="textSecondary" numberOfLines={2} style={styles.inlineLabel}>
            {label}
          </Text>
          <View style={styles.inlineValue}>{children}</View>
          {trailing}
        </View>
      )}
      {footer}
    </View>
  );
}

/** Fila de una sola línea en ambos estilos: etiqueta que llena y un control compacto al final. */
export function FormRowLine({
  label,
  children,
  leading,
  hint,
}: {
  readonly label: string;
  readonly children: ReactNode;
  readonly leading?: ReactNode;
  /** Explicación corta debajo de la etiqueta. */
  readonly hint?: string | undefined;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.row}>
      {leading}
      <View style={styles.fill}>
        <Text tone="textSecondary" numberOfLines={2}>
          {label}
        </Text>
        {hint ? (
          <Text variant="caption" tone="textSecondary" numberOfLines={2}>
            {hint}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}
