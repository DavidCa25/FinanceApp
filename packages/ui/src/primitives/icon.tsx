import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme/theme-provider';
import type { ColorRoles } from '../tokens/colors';
import { type IconName, iconPaths } from './icon-paths';

export interface IconProps {
  readonly name: IconName;
  readonly size?: number;
  readonly tone?: keyof ColorRoles;
  /** Color exacto (ej. el de una categoría); tiene prioridad sobre `tone`. */
  readonly color?: string;
  /** Si se omite, el ícono es decorativo y se oculta a lectores de pantalla. */
  readonly accessibilityLabel?: string;
}

const DEFAULT_ICON_SIZE = 22;
const STROKE_WIDTH = 1.8;

/** Ícono de trazo del set de Nido (1.8 px, puntas redondas). */
export function Icon({
  name,
  size = DEFAULT_ICON_SIZE,
  tone = 'textPrimary',
  color,
  accessibilityLabel,
}: IconProps) {
  const { colors } = useTheme();
  const decorative = !accessibilityLabel;
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color ?? colors[tone]}
      strokeWidth={STROKE_WIDTH}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={!decorative}
      {...(accessibilityLabel ? { accessibilityLabel } : {})}
      aria-hidden={decorative}
    >
      <Path d={iconPaths[name]} />
    </Svg>
  );
}
