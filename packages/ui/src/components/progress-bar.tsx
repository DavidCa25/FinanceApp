import { StyleSheet, View } from 'react-native';
import { type Theme, useThemedStyles } from '../theme';

export type ProgressTone = 'accent' | 'inverse' | 'danger';

export interface ProgressBarProps {
  /** 0 a 1 (se recorta a ese rango). */
  readonly value: number;
  readonly tone?: ProgressTone;
  readonly height?: number;
  readonly accessibilityLabel: string;
}

const DEFAULT_HEIGHT = 8;
const PERCENT = 100;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    track: { backgroundColor: theme.colors.surfaceRaised, overflow: 'hidden' },
    accent: { backgroundColor: theme.colors.accent },
    inverse: { backgroundColor: theme.colors.inverse },
    danger: { backgroundColor: theme.colors.danger },
  });

export function ProgressBar({
  value,
  tone = 'accent',
  height = DEFAULT_HEIGHT,
  accessibilityLabel,
}: ProgressBarProps) {
  const styles = useThemedStyles(createStyles);
  const clamped = Math.min(1, Math.max(0, value));
  const radius = { height, borderRadius: height / 2 };
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: PERCENT, now: Math.round(clamped * PERCENT) }}
      style={[styles.track, radius]}
    >
      <View style={[styles[tone], radius, { width: `${clamped * PERCENT}%` }]} />
    </View>
  );
}
