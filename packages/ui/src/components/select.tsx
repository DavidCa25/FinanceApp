import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../primitives/icon';
import { glassEffect } from '../primitives/material-effects';
import { Text } from '../primitives/text';
import { type Theme, useTheme, useThemedStyles } from '../theme';
import { minTouchTarget } from '../tokens/scale';
import { OptionPopover, OptionTile, type SelectOption, useOptionPopover } from './option-popover';

export type { SelectOption } from './option-popover';

export interface SelectProps<Value extends string> {
  readonly options: readonly SelectOption<Value>[];
  readonly value: Value | null;
  readonly onChange: (value: Value) => void;
  /** Nombre del campo: lo lee el lector de pantalla y titula la hoja. */
  readonly accessibilityLabel: string;
  readonly placeholder?: string;
}

const FIELD_HEIGHT = 52;
const TILE = 28;
const PRESSED_OPACITY = 0.7;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    field: {
      minHeight: Math.max(FIELD_HEIGHT, minTouchTarget),
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.materials.radius.control,
      borderWidth: 1,
      borderColor: theme.materials.stroke,
      backgroundColor: theme.materials.fill,
      ...glassEffect(theme.materials),
    },
    fieldText: { flex: 1, minWidth: 0 },
  });

/**
 * Campo para elegir una opción de una lista larga (categoría, cuenta, proyecto…).
 * En Cristal abre un menú junto al campo; en Premium, una hoja desde abajo.
 */
export function Select<Value extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  placeholder = 'Elegir',
}: SelectProps<Value>) {
  const styles = useThemedStyles(createStyles);
  const { materials } = useTheme();
  const popover = useOptionPopover();
  const current = options.find((option) => option.value === value) ?? null;
  const asMenu = materials.picker === 'menu';

  return (
    <>
      <Pressable
        ref={popover.triggerRef}
        accessibilityRole="button"
        accessibilityLabel={`${accessibilityLabel}: ${current?.label ?? placeholder}`}
        accessibilityState={{ expanded: popover.open }}
        onPress={popover.show}
        style={({ pressed }) => [styles.field, pressed && { opacity: PRESSED_OPACITY }]}
      >
        {current?.icon && current.color ? (
          <OptionTile icon={current.icon} color={current.color} size={TILE} tinted={!asMenu} />
        ) : null}
        <View style={styles.fieldText}>
          <Text
            variant="bodyStrong"
            tone={current ? 'textPrimary' : 'textSecondary'}
            numberOfLines={1}
          >
            {current?.label ?? placeholder}
          </Text>
        </View>
        <Icon name={asMenu ? 'chevronUpDown' : 'chevronDown'} size={18} tone="textSecondary" />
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
        title={accessibilityLabel}
      />
    </>
  );
}
