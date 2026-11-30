import { View, type ViewProps, type ViewStyle } from 'react-native';
import { type SpacingToken, spacing } from '../tokens/scale';

export interface StackProps extends ViewProps {
  readonly direction?: 'column' | 'row';
  readonly gap?: SpacingToken;
  readonly padding?: SpacingToken;
  readonly align?: ViewStyle['alignItems'];
  readonly justify?: ViewStyle['justifyContent'];
  readonly wrap?: boolean;
  readonly grow?: boolean;
  /** Ocupa el espacio disponible en su eje (flex: 1). */
  readonly fill?: boolean;
}

/** Contenedor de layout: apila hijos en fila o columna con espaciado del sistema. */
export function Stack({
  direction = 'column',
  gap = 'none',
  padding = 'none',
  align,
  justify,
  wrap = false,
  grow = false,
  fill = false,
  style,
  ...rest
}: StackProps) {
  return (
    <View
      {...rest}
      style={[
        {
          flexDirection: direction,
          gap: spacing[gap],
          padding: spacing[padding],
          alignItems: align,
          justifyContent: justify,
          flexWrap: wrap ? 'wrap' : 'nowrap',
          flexGrow: grow ? 1 : 0,
          ...(fill ? { flex: 1 } : {}),
        },
        style,
      ]}
    />
  );
}
