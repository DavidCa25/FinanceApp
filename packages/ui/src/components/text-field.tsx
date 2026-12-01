import { StyleSheet, TextInput, type TextInputProps } from 'react-native';
import { glassEffect } from '../primitives/material-effects';
import { Stack } from '../primitives/stack';
import { Text } from '../primitives/text';
import { type Theme, useTheme, useThemedStyles } from '../theme';
import { minTouchTarget } from '../tokens/scale';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  readonly label: string;
  readonly hint?: string;
  readonly error?: string | null;
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    input: {
      minHeight: minTouchTarget + theme.spacing.xxs,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.materials.radius.control,
      borderWidth: 1,
      borderColor: theme.materials.stroke,
      backgroundColor: theme.materials.fill,
      color: theme.colors.textPrimary,
      ...theme.typography.body,
      ...glassEffect(theme.materials),
    },
    invalid: { borderColor: theme.colors.danger },
  });

export function TextField({ label, hint, error, ...inputProps }: TextFieldProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  return (
    <Stack gap="xxs">
      <Text variant="label" tone="textSecondary">
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textSecondary}
        style={[styles.input, error ? styles.invalid : null]}
        {...inputProps}
      />
      {error ? (
        <Text variant="caption" tone="danger" accessibilityRole="alert">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="textSecondary">
          {hint}
        </Text>
      ) : null}
    </Stack>
  );
}
