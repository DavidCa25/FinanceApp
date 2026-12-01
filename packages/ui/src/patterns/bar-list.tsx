import { ProgressBar } from '../components/progress-bar';
import { formatCurrency } from '../format/currency';
import { Stack } from '../primitives/stack';
import { Text } from '../primitives/text';

export interface BarListItem {
  readonly key: string;
  readonly label: string;
  readonly cents: number;
}

export interface BarListProps {
  readonly items: readonly BarListItem[];
  /** Si no se da, la barra más larga es el valor mayor de la lista. */
  readonly maxCents?: number;
  readonly emptyText?: string;
}

/** Comparación simple con barras (reportes, categorías, patrimonio). Sin librería de gráficas. */
export function BarList({ items, maxCents, emptyText }: BarListProps) {
  const max = maxCents ?? Math.max(0, ...items.map((item) => item.cents));
  if (items.length === 0 && emptyText) return <Text tone="textSecondary">{emptyText}</Text>;
  return (
    <Stack gap="sm">
      {items.map((item) => (
        <Stack key={item.key} gap="xxs">
          <Stack direction="row" justify="space-between" gap="sm">
            <Text variant="caption">{item.label}</Text>
            <Text variant="caption" tone="textSecondary">
              {formatCurrency(item.cents)}
            </Text>
          </Stack>
          <ProgressBar
            value={max > 0 ? item.cents / max : 0}
            accessibilityLabel={`${item.label}: ${formatCurrency(item.cents)}`}
          />
        </Stack>
      ))}
    </Stack>
  );
}
