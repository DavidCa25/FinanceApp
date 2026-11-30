import type { ReactNode } from 'react';
import { IconButton } from '../components/icon-button';
import { Stack } from '../primitives/stack';
import { Text } from '../primitives/text';

export interface ScreenHeaderProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly onBack?: () => void;
  readonly trailing?: ReactNode;
}

/** Encabezado de pantalla: regresar (opcional), título y una acción a la derecha. */
export function ScreenHeader({ title, subtitle, onBack, trailing }: ScreenHeaderProps) {
  return (
    <Stack direction="row" align="center" justify="space-between" gap="sm">
      <Stack direction="row" align="center" gap="sm" fill>
        {onBack ? <IconButton icon="back" accessibilityLabel="Regresar" onPress={onBack} /> : null}
        <Stack fill>
          <Text variant="title" accessibilityRole="header" numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text variant="caption" tone="textSecondary">
              {subtitle}
            </Text>
          ) : null}
        </Stack>
      </Stack>
      {trailing}
    </Stack>
  );
}
