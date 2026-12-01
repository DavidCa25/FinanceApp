import { Pressable } from 'react-native';
import {
  OptionPopover,
  OptionTile,
  type SelectOption,
  useOptionPopover,
} from '../components/option-popover';
import { Icon } from '../primitives/icon';
import type { IconName } from '../primitives/icon-paths';
import { Text } from '../primitives/text';
import { useTheme } from '../theme';
import { FormRowFrame, INLINE_TILE, RowIcon } from './form-row';

export interface SelectRowProps<Value extends string> {
  /** Etiqueta de la fila; titula el menú y nombra al botón («Categoría: Súper»). */
  readonly label: string;
  readonly options: readonly SelectOption<Value>[];
  readonly value: Value | null;
  readonly onChange: (value: Value) => void;
  readonly placeholder?: string;
  /** Ícono de la fila cuando la opción elegida no trae uno (ej. «Cuenta»). */
  readonly icon?: IconName;
}

const PRESSED_OPACITY = 0.7;

/**
 * Fila de un `FormGroup` que abre un menú (Cristal) o una hoja (Premium) para elegir
 * una opción. Comparte con `Select` la lista de opciones.
 */
export function SelectRow<Value extends string>({
  label,
  options,
  value,
  onChange,
  placeholder = 'Elegir',
  icon,
}: SelectRowProps<Value>) {
  const { materials } = useTheme();
  const popover = useOptionPopover();
  const current = options.find((option) => option.value === value) ?? null;
  const stacked = materials.layout.row === 'stacked';
  const currentLabel = current?.label ?? placeholder;
  const leadingIcon = current?.icon ?? icon;
  const valueTone = current ? 'textPrimary' : 'textSecondary';

  return (
    <>
      <Pressable
        ref={popover.triggerRef}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${currentLabel}`}
        accessibilityState={{ expanded: popover.open }}
        onPress={popover.show}
        style={({ pressed }) => (pressed ? { opacity: PRESSED_OPACITY } : null)}
      >
        <FormRowFrame
          label={label}
          leading={leadingIcon ? <RowIcon icon={leadingIcon} color={current?.color} /> : null}
          trailing={
            <Icon name={stacked ? 'chevronDown' : 'chevronUpDown'} size={18} tone="textSecondary" />
          }
        >
          {stacked ? (
            <Text variant="bodyStrong" tone={valueTone} numberOfLines={1}>
              {currentLabel}
            </Text>
          ) : (
            <>
              {current?.icon && current.color ? (
                <OptionTile
                  icon={current.icon}
                  color={current.color}
                  size={INLINE_TILE}
                  tinted={false}
                />
              ) : null}
              <Text tone={valueTone} numberOfLines={1}>
                {currentLabel}
              </Text>
            </>
          )}
        </FormRowFrame>
      </Pressable>
      <OptionPopover
        visible={popover.open}
        anchor={popover.anchor}
        options={options}
        value={value}
        onChoose={(next) => {
          onChange(next);
          popover.hide();
        }}
        onClose={popover.hide}
        title={label}
      />
    </>
  );
}
