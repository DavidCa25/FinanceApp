import { View, type ViewProps } from 'react-native';
import { useTheme } from '../theme/theme-provider';
import { type RadiusToken, radii, type SpacingToken, spacing } from '../tokens/scale';

export type SurfaceTone =
  | 'surface'
  | 'raised'
  | 'inverse'
  | 'emphasis'
  | 'accent'
  | 'danger'
  | 'success';

export interface SurfaceProps extends ViewProps {
  readonly tone?: SurfaceTone;
  readonly radius?: RadiusToken;
  readonly padding?: SpacingToken;
  readonly bordered?: boolean;
}

/** Superficie con fondo y esquinas del sistema: base de tarjetas y paneles. */
export function Surface({
  tone = 'surface',
  radius = 'lg',
  padding = 'md',
  bordered = false,
  style,
  ...rest
}: SurfaceProps) {
  const { colors } = useTheme();
  const background: Record<SurfaceTone, string> = {
    surface: colors.surface,
    raised: colors.surfaceRaised,
    inverse: colors.inverse,
    emphasis: colors.emphasis,
    accent: colors.accent,
    danger: colors.dangerSurface,
    success: colors.successSurface,
  };
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: background[tone],
          borderRadius: radii[radius],
          padding: spacing[padding],
          borderWidth: bordered ? 1 : 0,
          borderColor: colors.border,
        },
        style,
      ]}
    />
  );
}
