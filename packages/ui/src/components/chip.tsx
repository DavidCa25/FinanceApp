import { Pressable, StyleSheet } from 'react-native';
import { Stack } from '../primitives/stack';
import { Text } from '../primitives/text';
import { type Theme, useThemedStyles } from '../theme';
import { minTouchTarget } from '../tokens/scale';

export interface ChipProps {
  readonly label: string;
  readonly selected?: boolean;
  readonly onPress?: () => void;
}

const CHIP_HEIGHT = 36;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    chip: {
      minHeight: CHIP_HEIGHT,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.md,
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
    selected: { backgroundColor: theme.colors.inverse, borderColor: theme.colors.inverse },
    hitSlop: {
      top: (minTouchTarget - CHIP_HEIGHT) / 2,
      bottom: (minTouchTarget - CHIP_HEIGHT) / 2,
    },
  });

export function Chip({ label, selected = false, onPress }: ChipProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={styles.hitSlop}
      style={[styles.chip, selected && styles.selected]}
    >
      <Text variant="bodyStrong" tone={selected ? 'onInverse' : 'textPrimary'}>
        {label}
      </Text>
    </Pressable>
  );
}

export interface ChipOption<Value extends string> {
  readonly value: Value;
  readonly label: string;
}

export interface ChipGroupProps<Value extends string> {
  readonly options: readonly ChipOption<Value>[];
  readonly value: Value | null;
  readonly onChange: (value: Value) => void;
  readonly accessibilityLabel: string;
}

/** Selección única con chips: la forma de elegir sin formularios. */
export function ChipGroup<Value extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: ChipGroupProps<Value>) {
  return (
    <Stack
      direction="row"
      gap="xs"
      wrap
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
    >
      {options.map((option) => (
        <Chip
          key={option.value}
          label={option.label}
          selected={option.value === value}
          onPress={() => onChange(option.value)}
        />
      ))}
    </Stack>
  );
}
