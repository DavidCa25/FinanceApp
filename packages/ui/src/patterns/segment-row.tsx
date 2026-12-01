import { SegmentedControl, type SegmentOption } from '../components/segmented-control';
import type { IconName } from '../primitives/icon-paths';
import { useTheme } from '../theme';
import { FormRowLine, RowIcon } from './form-row';

export interface SegmentRowProps<Value extends string> {
  /** Etiqueta de la fila; también nombra al grupo de opciones. */
  readonly label: string;
  readonly options: readonly SegmentOption<Value>[];
  readonly value: Value;
  readonly onChange: (value: Value) => void;
  /** Ícono de la fila en la distribución apilada (Premium). */
  readonly icon?: IconName;
}

/** Fila de un `FormGroup` con un mini segmentado al final (De quién: Mío/Mitad/Proporcional). */
export function SegmentRow<Value extends string>({
  label,
  options,
  value,
  onChange,
  icon,
}: SegmentRowProps<Value>) {
  const { materials } = useTheme();
  const withIcon = icon && materials.layout.row === 'stacked';
  return (
    <FormRowLine label={label} leading={withIcon ? <RowIcon icon={icon} /> : null}>
      <SegmentedControl
        size="compact"
        accessibilityLabel={label}
        options={options}
        value={value}
        onChange={onChange}
      />
    </FormRowLine>
  );
}
