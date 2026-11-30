import { Pressable, StyleSheet } from 'react-native';
import { Icon } from '../primitives/icon';
import type { IconName } from '../primitives/icon-paths';
import { Stack } from '../primitives/stack';
import { Text } from '../primitives/text';
import { type Theme, useThemedStyles } from '../theme';
import { minTouchTarget } from '../tokens/scale';

export interface SegmentOption<Value extends string> {
  readonly value: Value;
  readonly label: string;
  readonly icon?: IconName;
}

export interface SegmentedControlProps<Value extends string> {
  readonly options: readonly SegmentOption<Value>[];
  readonly value: Value;
  readonly onChange: (value: Value) => void;
  readonly accessibilityLabel: string;
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    track: {
      flexDirection: 'row',
      padding: theme.spacing.xxs,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    segment: {
      flex: 1,
      minHeight: minTouchTarget - theme.spacing.xxs,
      borderRadius: theme.radii.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    selected: { backgroundColor: theme.colors.inverse },
  });

export function SegmentedControl<Value extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: SegmentedControlProps<Value>) {
  const styles = useThemedStyles(createStyles);
  return (
    <Stack
      style={styles.track}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
    >
      {options.map((option) => {
        const selected = option.value === value;
        const tone = selected ? 'onInverse' : 'textSecondary';
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected && styles.selected]}
          >
            <Stack direction="row" gap="xxs" align="center">
              {option.icon ? <Icon name={option.icon} size={18} tone={tone} /> : null}
              <Text variant="bodyStrong" tone={tone}>
                {option.label}
              </Text>
            </Stack>
          </Pressable>
        );
      })}
    </Stack>
  );
}
