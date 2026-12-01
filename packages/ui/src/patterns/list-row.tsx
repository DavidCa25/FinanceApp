import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../primitives/icon';
import { Stack } from '../primitives/stack';
import { Text, type TextTone } from '../primitives/text';
import { type Theme, useThemedStyles } from '../theme';
import { minTouchTarget } from '../tokens/scale';

export interface ListRowProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly subtitleTone?: TextTone;
  readonly leading?: ReactNode;
  readonly trailing?: ReactNode;
  readonly onPress?: () => void;
  readonly accessibilityHint?: string;
}

const ROW_MIN_HEIGHT = 56;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {
      minHeight: Math.max(ROW_MIN_HEIGHT, minTouchTarget),
      paddingVertical: theme.spacing.xs,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.materials.stroke,
    },
    content: { flex: 1, minWidth: 0 },
  });

/** Fila de lista: título, detalle y valor a la derecha. Se vuelve botón si recibe `onPress`. */
export function ListRow({
  title,
  subtitle,
  subtitleTone = 'textSecondary',
  leading,
  trailing,
  onPress,
  accessibilityHint,
}: ListRowProps) {
  const styles = useThemedStyles(createStyles);
  const body = (
    <>
      {leading}
      <View style={styles.content}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" tone={subtitleTone} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Stack direction="row" gap="xs" align="center">
        {trailing}
        {onPress ? <Icon name="chevron" size={18} tone="textSecondary" /> : null}
      </Stack>
    </>
  );
  if (!onPress) return <View style={styles.row}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      {...(accessibilityHint ? { accessibilityHint } : {})}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
    >
      {body}
    </Pressable>
  );
}
