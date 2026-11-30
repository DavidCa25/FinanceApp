import type { ReactNode } from 'react';
import { Pressable } from 'react-native';
import { Stack } from '../primitives/stack';
import { Surface } from '../primitives/surface';
import { Text } from '../primitives/text';

export interface SectionProps {
  readonly title: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
  readonly children: ReactNode;
  /** Envuelve el contenido en una tarjeta. */
  readonly card?: boolean;
}

/** Bloque con título (y acción opcional) que agrupa contenido de una pantalla. */
export function Section({ title, actionLabel, onAction, children, card = false }: SectionProps) {
  return (
    <Stack gap="xs">
      <Stack direction="row" justify="space-between" align="center">
        <Text variant="label" tone="textSecondary" accessibilityRole="header">
          {title}
        </Text>
        {actionLabel && onAction ? (
          <Pressable accessibilityRole="link" onPress={onAction} hitSlop={12}>
            <Text variant="bodyStrong" tone="textSecondary">
              {actionLabel}
            </Text>
          </Pressable>
        ) : null}
      </Stack>
      {card ? (
        <Surface padding="none" style={{ paddingHorizontal: 16 }}>
          {children}
        </Surface>
      ) : (
        children
      )}
    </Stack>
  );
}
