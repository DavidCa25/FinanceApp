import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import { Text } from '../primitives/text';
import { type Theme, useTheme, useThemedStyles } from '../theme';
import { FormRowFrame } from './form-row';

export interface TextRowProps extends Omit<TextInputProps, 'style' | 'accessibilityLabel'> {
  /** Etiqueta visible; también es el nombre del campo para el lector de pantalla. */
  readonly label: string;
  readonly error?: string | null;
  /** Explicación corta debajo de la fila (se reemplaza por el error si lo hay). */
  readonly hint?: string;
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    input: {
      padding: 0,
      color: theme.colors.textPrimary,
      ...theme.typography.body,
    },
    inline: { flex: 1, minWidth: 0, textAlign: 'right' },
    stacked: { ...theme.typography.bodyStrong },
    footer: { paddingHorizontal: theme.spacing.md, paddingBottom: theme.spacing.xs },
  });

/** Fila de un `FormGroup` con un campo de texto (comercio, nota, monto…). */
export function TextRow({ label, error, hint, ...inputProps }: TextRowProps) {
  const styles = useThemedStyles(createStyles);
  const { colors, materials } = useTheme();
  const stacked = materials.layout.row === 'stacked';
  return (
    <FormRowFrame
      label={label}
      footer={
        error || hint ? (
          <View style={styles.footer}>
            {error ? (
              <Text variant="caption" tone="danger" accessibilityRole="alert">
                {error}
              </Text>
            ) : (
              <Text variant="caption" tone="textSecondary">
                {hint}
              </Text>
            )}
          </View>
        ) : null
      }
    >
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textSecondary}
        style={[styles.input, stacked ? styles.stacked : styles.inline]}
        {...inputProps}
      />
    </FormRowFrame>
  );
}
