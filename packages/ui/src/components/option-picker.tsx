import { fitsInSegments } from './option-picker-layout';
import { SegmentedControl } from './segmented-control';
import { Select, type SelectOption } from './select';

export { fitsInSegments } from './option-picker-layout';

export type OptionPickerPresentation = 'auto' | 'segmented' | 'select';

export interface OptionPickerProps<Value extends string> {
  readonly options: readonly SelectOption<Value>[];
  readonly value: Value | null;
  readonly onChange: (value: Value) => void;
  readonly accessibilityLabel: string;
  /** `auto`: segmentado si son pocas opciones cortas; si no, desplegable. */
  readonly presentation?: OptionPickerPresentation;
  readonly placeholder?: string;
}

/**
 * Elegir una opción sin formularios largos. Reemplaza a las píldoras apiladas:
 * pocas opciones → control segmentado; muchas (categorías, cuentas…) → desplegable.
 */
export function OptionPicker<Value extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  presentation = 'auto',
  placeholder,
}: OptionPickerProps<Value>) {
  const asSegments =
    presentation === 'segmented' || (presentation === 'auto' && fitsInSegments(options));
  if (asSegments && value !== null) {
    return (
      <SegmentedControl
        options={options}
        value={value}
        onChange={onChange}
        accessibilityLabel={accessibilityLabel}
      />
    );
  }
  return (
    <Select
      options={options}
      value={value}
      onChange={onChange}
      accessibilityLabel={accessibilityLabel}
      {...(placeholder ? { placeholder } : {})}
    />
  );
}
