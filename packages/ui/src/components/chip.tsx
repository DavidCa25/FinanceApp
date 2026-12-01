import { Pressable, StyleSheet } from 'react-native';
import { glassEffect } from '../primitives/material-effects';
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
      borderRadius: Math.min(theme.materials.radius.button, CHIP_HEIGHT / 2),
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: theme.materials.stroke,
      backgroundColor: theme.materials.fill,
      ...glassEffect(theme.materials),
    },
    selected: { backgroundColor: theme.materials.selected },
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
      <Text variant="bodyStrong" tone={selected ? 'onSelected' : 'textPrimary'}>
        {label}
      </Text>
    </Pressable>
  );
}
