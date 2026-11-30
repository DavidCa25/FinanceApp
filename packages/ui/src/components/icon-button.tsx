import { Pressable, StyleSheet } from 'react-native';
import { Icon } from '../primitives/icon';
import type { IconName } from '../primitives/icon-paths';
import { type Theme, useThemedStyles } from '../theme';
import { minTouchTarget } from '../tokens/scale';

export interface IconButtonProps {
  readonly icon: IconName;
  readonly accessibilityLabel: string;
  readonly onPress: () => void;
  readonly tone?: 'surface' | 'inverse' | 'accent';
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    base: {
      width: minTouchTarget,
      height: minTouchTarget,
      borderRadius: theme.radii.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    surface: { backgroundColor: theme.colors.surface },
    inverse: { backgroundColor: theme.colors.inverse },
    accent: { backgroundColor: theme.colors.accent },
  });

const iconTone = { surface: 'textPrimary', inverse: 'onInverse', accent: 'onAccent' } as const;

export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  tone = 'surface',
}: IconButtonProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.base, styles[tone], pressed && { opacity: 0.85 }]}
    >
      <Icon name={icon} tone={iconTone[tone]} />
    </Pressable>
  );
}
