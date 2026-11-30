import { StyleSheet, TextInput, type TextInputProps } from 'react-native';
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
      borderRadius: theme.radii.md,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
      color: theme.colors.textPrimary,
      ...theme.typography.body,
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
