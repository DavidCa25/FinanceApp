import { Pressable, StyleSheet, View } from 'react-native';
import { Stack } from '../primitives/stack';
import { Text } from '../primitives/text';
import { type Theme, useThemedStyles } from '../theme';
import { minTouchTarget } from '../tokens/scale';

export interface SwitchProps {
  readonly label: string;
  readonly value: boolean;
  readonly onChange: (value: boolean) => void;
  /** Explicación corta debajo de la etiqueta. */
  readonly hint?: string;
}

const TRACK_WIDTH = 51;
const TRACK_HEIGHT = 31;
const KNOB_INSET = 2;
const KNOB_SIZE = TRACK_HEIGHT - KNOB_INSET * 2;
const KNOB_COLOR = '#FFFFFF';
const PRESSED_OPACITY = 0.8;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {
      minHeight: minTouchTarget,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    text: { flex: 1, minWidth: 0 },
    track: {
      width: TRACK_WIDTH,
      height: TRACK_HEIGHT,
      borderRadius: TRACK_HEIGHT / 2,
      padding: KNOB_INSET,
      backgroundColor: theme.materials.stroke,
      justifyContent: 'center',
    },
    on: { backgroundColor: theme.colors.accent },
    knob: {
      width: KNOB_SIZE,
      height: KNOB_SIZE,
      borderRadius: KNOB_SIZE / 2,
      backgroundColor: KNOB_COLOR,
      boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
    },
    knobOn: { alignSelf: 'flex-end' },
  });

/** Pista y perilla del interruptor, sin etiqueta: la usan `Switch` y `SwitchRow`. */
export function SwitchTrack({ on }: { readonly on: boolean }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.track, on && styles.on]}>
      <View style={[styles.knob, on && styles.knobOn]} />
    </View>
  );
}

/** Interruptor con su etiqueta: para opciones de sí o no (privado, gasto hormiga…). */
export function Switch({ label, value, onChange, hint }: SwitchProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={({ pressed }) => [styles.row, pressed && { opacity: PRESSED_OPACITY }]}
    >
      <View style={styles.text}>
        <Stack gap="xxs">
          <Text>{label}</Text>
          {hint ? (
            <Text variant="caption" tone="textSecondary">
              {hint}
            </Text>
          ) : null}
        </Stack>
      </View>
      <SwitchTrack on={value} />
    </Pressable>
  );
}
