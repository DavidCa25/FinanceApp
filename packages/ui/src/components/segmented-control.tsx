import { Pressable, StyleSheet } from 'react-native';
import { Icon } from '../primitives/icon';
import type { IconName } from '../primitives/icon-paths';
import { glassEffect } from '../primitives/material-effects';
import { Stack } from '../primitives/stack';
import { Text } from '../primitives/text';
import { type Theme, useThemedStyles } from '../theme';
import { minTouchTarget } from '../tokens/scale';

export interface SegmentOption<Value extends string> {
  readonly value: Value;
  readonly label: string;
  /** Texto corto para el mini segmentado (ej. «Prop.»); el lector de pantalla dice `label`. */
  readonly shortLabel?: string;
  readonly icon?: IconName;
}

export interface SegmentedControlProps<Value extends string> {
  readonly options: readonly SegmentOption<Value>[];
  readonly value: Value;
  readonly onChange: (value: Value) => void;
  readonly accessibilityLabel: string;
  /** `compact`: mini segmentado que cabe dentro de una fila (De quién: Mío/Mitad/Prop.). */
  readonly size?: 'regular' | 'compact';
}

const SEGMENT_GAP = 2;
const COMPACT_HEIGHT = 32;
/** Cuánto se extiende el área táctil del mini segmentado hasta el mínimo accesible. */
const COMPACT_HIT_SLOP = (minTouchTarget - COMPACT_HEIGHT) / 2;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    track: {
      flexDirection: 'row',
      padding: theme.spacing.xxs,
      gap: SEGMENT_GAP,
      borderRadius: theme.materials.radius.control,
      backgroundColor: theme.materials.fill,
      borderWidth: 1,
      borderColor: theme.materials.stroke,
      ...glassEffect(theme.materials),
    },
    segment: {
      flex: 1,
      minWidth: 0,
      minHeight: minTouchTarget - theme.spacing.xxs,
      paddingHorizontal: theme.spacing.xs,
      borderRadius: theme.materials.radius.control - theme.spacing.xxs,
      borderWidth: 1,
      borderColor: 'transparent',
      alignItems: 'center',
      justifyContent: 'center',
    },
    compactTrack: {
      alignSelf: 'flex-end',
      flexShrink: 0,
      padding: SEGMENT_GAP,
      borderRadius: theme.radii.sm + SEGMENT_GAP,
      backgroundColor: theme.materials.fillRaised,
    },
    compactSegment: {
      // El mini segmentado mide lo que miden sus textos: nunca se encoge ni encima opciones.
      flexGrow: 0,
      flexShrink: 0,
      flexBasis: 'auto',
      minHeight: COMPACT_HEIGHT,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.sm,
    },
    label: { flexShrink: 1 },
    selected: {
      backgroundColor: theme.materials.selected,
      ...(theme.materials.highlight
        ? { borderColor: theme.materials.stroke, ...glassEffect(theme.materials) }
        : {}),
    },
  });

export function SegmentedControl<Value extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  size = 'regular',
}: SegmentedControlProps<Value>) {
  const styles = useThemedStyles(createStyles);
  const compact = size === 'compact';
  return (
    <Stack
      direction="row"
      style={[styles.track, compact && styles.compactTrack]}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
    >
      {options.map((option) => {
        const selected = option.value === value;
        const tone = selected ? 'onSelected' : 'textSecondary';
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            {...(compact ? { hitSlop: COMPACT_HIT_SLOP } : {})}
            style={[styles.segment, compact && styles.compactSegment, selected && styles.selected]}
          >
            <Stack direction="row" gap="xxs" align="center">
              {option.icon ? <Icon name={option.icon} size={18} tone={tone} /> : null}
              <Text
                variant="control"
                tone={tone}
                numberOfLines={1}
                style={compact ? null : styles.label}
              >
                {compact ? (option.shortLabel ?? option.label) : option.label}
              </Text>
            </Stack>
          </Pressable>
        );
      })}
    </Stack>
  );
}
