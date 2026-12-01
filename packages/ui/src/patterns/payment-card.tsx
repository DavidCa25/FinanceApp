import { Image, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ProgressBar } from '../components/progress-bar';
import { Stack } from '../primitives/stack';
import { Text } from '../primitives/text';
import { type Theme, useTheme, useThemedStyles } from '../theme';

/** Colores de la tarjeta ilustrada: degradado y color del texto. */
export interface CardPalette {
  readonly from: string;
  readonly to: string;
  readonly text: string;
}

export interface PaymentCardProps {
  readonly bank: string;
  readonly name: string;
  readonly last4?: string;
  /** «Crédito» o «Débito». */
  readonly kindLabel: string;
  readonly palette: CardPalette;
  /** Foto del frente de la tarjeta real; si existe, se usa en lugar de la ilustración. */
  readonly imageUrl?: string;
  /** 0–1: uso del límite (solo crédito). */
  readonly usage?: number;
  readonly usageLabel?: string;
  readonly highUsage?: boolean;
}

/** Proporción de una tarjeta física (ISO/IEC 7810 ID-1). */
const CARD_ASPECT_RATIO = 1.586;
const CARD_RADIUS = 18;
const GRADIENT_ID = 'cardGradient';
/** Velo oscuro detrás del texto sobre la foto, para que se lea con cualquier tarjeta. */
const PHOTO_LABEL_BACKGROUND = 'rgba(15, 17, 21, 0.55)';
const CARD_NUMBER_SPACING = 2;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      width: '100%',
      aspectRatio: CARD_ASPECT_RATIO,
      borderRadius: CARD_RADIUS,
      overflow: 'hidden',
      backgroundColor: theme.colors.emphasis,
    },
    layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
    content: { flex: 1, padding: theme.spacing.lg, justifyContent: 'space-between' },
    photoLabel: {
      alignSelf: 'flex-start',
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xxs,
      borderRadius: theme.radii.pill,
      backgroundColor: PHOTO_LABEL_BACKGROUND,
    },
  });

/** Tarjeta como se ve en la cartera: ilustrada con los colores del banco o con su foto real. */
export function PaymentCard({
  bank,
  name,
  last4,
  kindLabel,
  palette,
  imageUrl,
  usage,
  usageLabel,
  highUsage = false,
}: PaymentCardProps) {
  const styles = useThemedStyles(createStyles);
  const theme = useTheme();
  const textColor = imageUrl ? theme.colors.onEmphasis : palette.text;
  const label = [bank, name, last4 ? `terminación ${last4}` : null].filter(Boolean).join(', ');
  return (
    <Stack gap="xs">
      <View style={styles.card} accessibilityRole="image" accessibilityLabel={label}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={styles.layer} resizeMode="cover" />
        ) : (
          <Svg style={styles.layer} width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id={GRADIENT_ID} x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={palette.from} />
                <Stop offset="1" stopColor={palette.to} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${GRADIENT_ID})`} />
          </Svg>
        )}
        {imageUrl ? (
          <View style={styles.content}>
            <View style={styles.photoLabel}>
              <Text variant="caption" style={{ color: textColor }}>
                {last4 ? `${name} •••• ${last4}` : name}
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.content}>
            <Stack direction="row" justify="space-between" align="flex-start">
              <Text variant="bodyStrong" style={{ color: textColor }}>
                {bank}
              </Text>
              <Text variant="caption" style={{ color: textColor }}>
                {kindLabel}
              </Text>
            </Stack>
            <Stack gap="xxs">
              <Text variant="caption" style={{ color: textColor }}>
                {name}
              </Text>
              <Text
                variant="heading"
                style={{ color: textColor, letterSpacing: CARD_NUMBER_SPACING }}
              >
                {last4 ? `•••• ${last4}` : '•••• ••••'}
              </Text>
            </Stack>
          </View>
        )}
      </View>
      {usage !== undefined && usageLabel ? (
        <ProgressBar
          value={usage}
          tone={highUsage ? 'danger' : 'inverse'}
          height={6}
          accessibilityLabel={usageLabel}
        />
      ) : null}
    </Stack>
  );
}
