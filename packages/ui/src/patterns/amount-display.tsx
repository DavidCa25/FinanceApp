import { StyleSheet, View } from 'react-native';
import { formatCurrency, splitCurrency } from '../format/currency';
import { Stack } from '../primitives/stack';
import { Text } from '../primitives/text';
import { type Theme, useTheme, useThemedStyles } from '../theme';

export interface AmountDisplayProps {
  /** Monto en centavos. */
  readonly cents: number;
  /** Leyenda debajo del monto (fecha y hora, comercio…). */
  readonly caption?: string;
  /** Cómo lo lee el lector de pantalla; por omisión, el monto formateado. */
  readonly accessibilityLabel?: string;
}

const DOT_SIZE = 6;
const SYMBOL_GAP = 2;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: { alignItems: 'center', paddingVertical: theme.spacing.xs },
    split: { flexDirection: 'row', alignItems: 'flex-start', gap: SYMBOL_GAP },
    dot: {
      width: DOT_SIZE,
      height: DOT_SIZE,
      borderRadius: DOT_SIZE / 2,
      backgroundColor: theme.colors.accent,
    },
  });

/**
 * Monto protagonista de una captura con su leyenda. Según `theme.materials.layout.amount`:
 * - `plain` (Cristal): la cifra completa y la leyenda gris debajo.
 * - `split` (Premium): «$» pequeño en gris junto a la cifra, y la leyenda con un punto verde.
 */
export function AmountDisplay({ cents, caption, accessibilityLabel }: AmountDisplayProps) {
  const styles = useThemedStyles(createStyles);
  const { materials } = useTheme();
  const formatted = formatCurrency(cents);
  const split = materials.layout.amount === 'split';
  const { symbol, digits } = splitCurrency(formatted);

  return (
    <View style={styles.container} accessible accessibilityLabel={accessibilityLabel ?? formatted}>
      {split ? (
        <View style={styles.split}>
          <Text variant="amountSymbol" tone="textSecondary">
            {symbol}
          </Text>
          <Text variant="amount">{digits}</Text>
        </View>
      ) : (
        <Text variant="amount" align="center">
          {formatted}
        </Text>
      )}
      {caption ? (
        <Stack direction="row" align="center" gap="xs">
          {split ? <View style={styles.dot} /> : null}
          <Text variant="caption" tone="textSecondary">
            {caption}
          </Text>
        </Stack>
      ) : null}
    </View>
  );
}
