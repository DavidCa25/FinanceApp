import { formatCurrency } from '../format/currency';
import { Text, type TextProps } from '../primitives/text';

export interface MoneyTextProps extends Omit<TextProps, 'children'> {
  readonly cents: number;
  /** Antepone «+» a los montos positivos (ingresos). */
  readonly signed?: boolean;
}

/** Monto en pesos con la tipografía de cifras del sistema. */
export function MoneyText({ cents, signed = false, variant = 'heading', ...rest }: MoneyTextProps) {
  const prefix = signed && cents > 0 ? '+' : '';
  return (
    <Text variant={variant} {...rest}>
      {`${prefix}${formatCurrency(cents)}`}
    </Text>
  );
}
