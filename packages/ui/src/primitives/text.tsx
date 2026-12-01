import { Text as NativeText, type TextProps as NativeTextProps } from 'react-native';
import { useTheme } from '../theme/theme-provider';
import type { ColorRoles } from '../tokens/colors';
import type { TypographyVariant } from '../tokens/scale';

export type TextTone = keyof Pick<
  ColorRoles,
  | 'textPrimary'
  | 'textSecondary'
  | 'onAccent'
  | 'onInverse'
  | 'onEmphasis'
  | 'danger'
  | 'success'
  | 'accent'
  | 'onSelected'
>;

export interface TextProps extends NativeTextProps {
  readonly variant?: TypographyVariant;
  readonly tone?: TextTone;
  readonly align?: 'auto' | 'left' | 'center' | 'right';
}

export function Text({
  variant = 'body',
  tone = 'textPrimary',
  align = 'auto',
  style,
  ...rest
}: TextProps) {
  const theme = useTheme();
  const uppercase = variant === 'label';
  return (
    <NativeText
      {...rest}
      style={[
        theme.typography[variant],
        { color: theme.colors[tone], textAlign: align },
        uppercase && { textTransform: 'uppercase' },
        style,
      ]}
    />
  );
}
