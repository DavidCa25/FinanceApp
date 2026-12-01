import { View, type ViewProps } from 'react-native';
import { useTheme } from '../theme/theme-provider';
import { type RadiusToken, radii, type SpacingToken, spacing } from '../tokens/scale';
import { glassEffect } from './material-effects';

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
  /** Sin radio: el de tarjeta del estilo visual. */
  readonly radius?: RadiusToken;
  readonly padding?: SpacingToken;
  readonly bordered?: boolean;
}

/** Superficie con fondo y esquinas del sistema: base de tarjetas y paneles. */
export function Surface({
  tone = 'surface',
  radius,
  padding = 'md',
  bordered = false,
  style,
  ...rest
}: SurfaceProps) {
  const { colors, materials } = useTheme();
  const background: Record<SurfaceTone, string> = {
    surface: materials.fill,
    raised: materials.fillRaised,
    inverse: colors.inverse,
    emphasis: colors.emphasis,
    accent: colors.accent,
    danger: colors.dangerSurface,
    success: colors.successSurface,
  };
  // Tarjetas y paneles llevan el material del estilo: borde fino y, en cristal, desenfoque.
  const isMaterial = tone === 'surface' || tone === 'raised';
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: background[tone],
          borderRadius: radius ? radii[radius] : materials.radius.card,
          padding: spacing[padding],
          borderWidth: bordered || isMaterial ? 1 : 0,
          borderColor: isMaterial ? materials.stroke : colors.border,
        },
        isMaterial ? glassEffect(materials) : null,
        style,
      ]}
    />
  );
}
