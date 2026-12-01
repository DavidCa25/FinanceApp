import { createElement } from 'react';
import { Stack } from '../primitives/stack';
import { Text } from '../primitives/text';
import { useTheme } from '../theme';
import { minTouchTarget } from '../tokens/scale';
import type { DateFieldProps } from './date-field';

/** Web/PWA: `<input type="date">` abre el selector nativo de iOS Safari. */
export function DateField({ label, value, onChange, error, min }: DateFieldProps) {
  const theme = useTheme();
  const input = createElement('input', {
    type: 'date',
    value,
    min,
    'aria-label': label,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
    style: {
      minHeight: minTouchTarget + theme.spacing.xxs,
      padding: `0 ${theme.spacing.md}px`,
      borderRadius: theme.materials.radius.control,
      border: `1px solid ${error ? theme.colors.danger : theme.materials.stroke}`,
      backgroundColor: theme.materials.fill,
      color: theme.colors.textPrimary,
      fontFamily: theme.typography.body.fontFamily,
      fontSize: theme.typography.body.fontSize,
      colorScheme: theme.scheme,
    },
  });
  return (
    <Stack gap="xxs">
      <Text variant="label" tone="textSecondary">
        {label}
      </Text>
      {input}
      {error ? (
        <Text variant="caption" tone="danger" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </Stack>
  );
}
