import { Button } from '../components/button';
import { Icon } from '../primitives/icon';
import type { IconName } from '../primitives/icon-paths';
import { Stack } from '../primitives/stack';
import { Surface } from '../primitives/surface';
import { Text } from '../primitives/text';

export interface EmptyStateProps {
  readonly icon: IconName;
  readonly title: string;
  readonly body?: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
  readonly tone?: 'neutral' | 'danger';
}

/** Estado vacío o de error con una sola acción para salir de él. */
export function EmptyState({
  icon,
  title,
  body,
  actionLabel,
  onAction,
  tone = 'neutral',
}: EmptyStateProps) {
  return (
    <Surface tone={tone === 'danger' ? 'danger' : 'surface'} padding="xl">
      <Stack gap="xs" align="center">
        <Icon name={icon} size={28} tone={tone === 'danger' ? 'danger' : 'textPrimary'} />
        <Text
          variant="heading"
          align="center"
          {...(tone === 'danger' ? { accessibilityRole: 'alert' as const } : {})}
        >
          {title}
        </Text>
        {body ? (
          <Text tone="textSecondary" align="center">
            {body}
          </Text>
        ) : null}
        {actionLabel && onAction ? (
          <Button label={actionLabel} variant="secondary" onPress={onAction} />
        ) : null}
      </Stack>
    </Surface>
  );
}
