import Svg, { Circle, Path } from 'react-native-svg';
import { Stack } from '../primitives/stack';
import { Text } from '../primitives/text';
import { useTheme } from '../theme/theme-provider';
import { palette } from '../tokens/colors';

export interface LogoProps {
  readonly size?: number;
  readonly withWordmark?: boolean;
}

const DEFAULT_LOGO_SIZE = 40;
const WORDMARK_RATIO = 0.7;

/** Marca de Nido: dos círculos y su intersección (lo de cada quien y lo de los dos). */
export function Logo({ size = DEFAULT_LOGO_SIZE, withWordmark = false }: LogoProps) {
  const { colors } = useTheme();
  const mark = (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityLabel="Nido">
      <Circle cx={25} cy={32} r={15} fill="none" stroke={colors.textPrimary} strokeWidth={4} />
      <Circle cx={39} cy={32} r={15} fill="none" stroke={colors.textPrimary} strokeWidth={4} />
      <Path d="M32 18.73A15 15 0 0 1 32 45.27A15 15 0 0 1 32 18.73Z" fill={palette.sprout} />
    </Svg>
  );
  if (!withWordmark) return mark;

  return (
    <Stack direction="row" gap="xs" align="center">
      {mark}
      <Text variant="title" style={{ fontSize: size * WORDMARK_RATIO, lineHeight: size }}>
        nido
      </Text>
    </Stack>
  );
}
