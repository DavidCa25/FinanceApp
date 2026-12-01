import { Button } from '../components/button';
import { Icon } from '../primitives/icon';
import type { IconName } from '../primitives/icon-paths';
import { Stack } from '../primitives/stack';
import { Surface } from '../primitives/surface';
import { Text } from '../primitives/text';
import { Screen } from './screen';

export interface StatusAction {
  readonly label: string;
  readonly onPress: () => void;
}

export interface StatusScreenProps {
  readonly icon: IconName;
  readonly title: string;
  readonly body: string;
  /** Dato técnico opcional (código del error) para cuando haya que reportarlo. */
  readonly detail?: string;
  readonly primary?: StatusAction;
  readonly secondary?: StatusAction;
  readonly tone?: 'neutral' | 'danger';
}

/** Pantalla completa para un estado del sistema (no encontrado, error, sin conexión) con salida clara. */
export function StatusScreen({
  icon,
  title,
  body,
  detail,
  primary,
  secondary,
  tone = 'neutral',
}: StatusScreenProps) {
  const isDanger = tone === 'danger';
  return (
    <Screen scrollable={false}>
      <Stack grow justify="center" gap="xl" padding="md">
        <Stack gap="md" align="center">
          <Surface tone={isDanger ? 'danger' : 'raised'} radius="pill" padding="lg">
            <Icon name={icon} size={36} tone={isDanger ? 'danger' : 'textPrimary'} />
          </Surface>
          <Text variant="title" align="center" accessibilityRole="header">
            {title}
          </Text>
          <Text tone="textSecondary" align="center">
            {body}
          </Text>
          {detail ? (
            <Text variant="caption" tone="textSecondary" align="center">
              {detail}
            </Text>
          ) : null}
        </Stack>
        <Stack gap="sm">
          {primary ? <Button label={primary.label} onPress={primary.onPress} fullWidth /> : null}
          {secondary ? (
            <Button label={secondary.label} variant="ghost" onPress={secondary.onPress} fullWidth />
          ) : null}
        </Stack>
      </Stack>
    </Screen>
  );
}
