import { ActivityIndicator, Pressable, type PressableProps, StyleSheet } from 'react-native';
import { Icon } from '../primitives/icon';
import type { IconName } from '../primitives/icon-paths';
import { glassEffect } from '../primitives/material-effects';
import { Stack } from '../primitives/stack';
import { Text, type TextTone } from '../primitives/text';
import { type Theme, useThemedStyles } from '../theme';
import { minTouchTarget } from '../tokens/scale';

export type ButtonVariant = 'primary' | 'inverse' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  readonly label: string;
  readonly variant?: ButtonVariant;
  readonly icon?: IconName;
  readonly loading?: boolean;
  readonly fullWidth?: boolean;
}

const LARGE_BUTTON_HEIGHT = 56;
const PRESSED_OPACITY = 0.85;
const DISABLED_OPACITY = 0.5;

const toneFor: Record<ButtonVariant, TextTone> = {
  primary: 'onAccent',
  inverse: 'onInverse',
  secondary: 'textPrimary',
  ghost: 'textPrimary',
  danger: 'danger',
};

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    base: {
      minHeight: Math.max(LARGE_BUTTON_HEIGHT, minTouchTarget),
      paddingHorizontal: theme.spacing.lg,
      borderRadius: theme.materials.radius.button,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: 'transparent',
    },
    primary: { backgroundColor: theme.materials.primary, ...glassEffect(theme.materials) },
    inverse: { backgroundColor: theme.colors.inverse },
    secondary: {
      backgroundColor: theme.materials.fill,
      borderColor: theme.materials.stroke,
      ...glassEffect(theme.materials),
    },
    ghost: { backgroundColor: 'transparent' },
    danger: {
      backgroundColor: theme.colors.dangerSurface,
      borderColor: theme.colors.dangerSurface,
    },
    fullWidth: { alignSelf: 'stretch' },
  });

/** Botón del sistema. Una sola acción principal (`primary`) por pantalla. */
export function Button({
  label,
  variant = 'primary',
  icon,
  loading = false,
  fullWidth = false,
  disabled,
  ...rest
}: ButtonProps) {
  const styles = useThemedStyles(createStyles);
  const tone = toneFor[variant];
  const isDisabled = disabled === true || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        fullWidth && styles.fullWidth,
        { opacity: isDisabled ? DISABLED_OPACITY : pressed ? PRESSED_OPACITY : 1 },
      ]}
      {...rest}
    >
      <Stack direction="row" gap="xs" align="center">
        {loading ? <ActivityIndicator /> : icon ? <Icon name={icon} tone={tone} /> : null}
        <Text variant="bodyStrong" tone={tone}>
          {label}
        </Text>
      </Stack>
    </Pressable>
  );
}
