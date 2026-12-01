import type { UnrecognizedEvent } from '@nido/application';
import { Badge, Button, Stack, Surface, Text } from '@nido/ui';
import { formatDayLabel, formatTime } from '@/shared/format/dates';
import { strings } from '../strings';

export interface UnrecognizedCardProps {
  readonly event: UnrecognizedEvent;
  readonly onTeach: () => void;
  readonly onDiscard: () => void;
  readonly busy: boolean;
}

/** Aviso que no entendimos: se muestra tal cual para enseñarle el formato con un toque. */
export function UnrecognizedCard({ event, onTeach, onDiscard, busy }: UnrecognizedCardProps) {
  const when = `${formatDayLabel(event.receivedAt)} ${formatTime(event.receivedAt)}`;
  return (
    <Surface padding="md" accessibilityLabel={`Aviso sin reconocer: ${event.message}`}>
      <Stack gap="sm">
        <Stack direction="row" justify="space-between" align="center" gap="sm">
          <Badge
            label={
              event.source
                ? strings.unrecognized.from(event.source)
                : strings.unrecognized.unknownSource
            }
          />
          <Text variant="caption" tone="textSecondary">
            {when}
          </Text>
        </Stack>
        <Text selectable>{event.message}</Text>
        <Stack direction="row" gap="xs">
          <Stack fill>
            <Button
              label={strings.unrecognized.teach}
              variant="inverse"
              onPress={onTeach}
              disabled={busy}
            />
          </Stack>
          <Stack fill>
            <Button
              label={strings.unrecognized.discard}
              variant="ghost"
              onPress={onDiscard}
              disabled={busy}
            />
          </Stack>
        </Stack>
      </Stack>
    </Surface>
  );
}
