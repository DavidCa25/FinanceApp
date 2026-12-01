import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../primitives/icon';
import { Text } from '../primitives/text';
import { type Theme, useThemedStyles } from '../theme';
import { minTouchTarget } from '../tokens/scale';

export interface DisclosureProps {
  readonly title: string;
  readonly expanded: boolean;
  readonly onToggle: () => void;
  readonly children: ReactNode;
}

const PRESSED_OPACITY = 0.7;
const ROTATED = '90deg';

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    header: {
      minHeight: minTouchTarget,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    title: { flex: 1, minWidth: 0 },
    open: { transform: [{ rotate: ROTATED }] },
    content: { paddingBottom: theme.spacing.sm },
  });

/**
 * Sección plegable (acordeón): solo el título hasta que se toca. La controla quien la usa,
 * para poder dejar una sola abierta a la vez y que la pantalla no crezca de más.
 */
export function Disclosure({ title, expanded, onToggle, children }: DisclosureProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded }}
        onPress={onToggle}
        style={({ pressed }) => [styles.header, pressed && { opacity: PRESSED_OPACITY }]}
      >
        <View style={styles.title}>
          <Text variant="bodyStrong">{title}</Text>
        </View>
        <View style={expanded ? styles.open : undefined}>
          <Icon name="chevron" size={18} tone="textSecondary" />
        </View>
      </Pressable>
      {expanded ? <View style={styles.content}>{children}</View> : null}
    </View>
  );
}
