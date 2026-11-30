import {
  Badge,
  Button,
  ListRow,
  Screen,
  ScreenHeader,
  Section,
  Stack,
  Surface,
  Text,
  TextField,
} from '@nido/ui';
import { useState } from 'react';
import { QueryState } from '@/shared/components/query-state';
import { errorMessage } from '@/shared/data/result-query';
import { formatShortDate } from '@/shared/format/dates';
import { useApplePayEndpoint, useShortcutActions, useShortcutTokens } from '../hooks/use-shortcuts';
import { strings } from '../strings';

/** Configura el atajo de Apple Pay: crea la clave del dispositivo y explica cómo armarlo. */
export function ShortcutsScreen({ onBack }: { readonly onBack: () => void }) {
  const tokens = useShortcutTokens();
  const { create, revoke } = useShortcutActions();
  const endpoint = useApplePayEndpoint();
  const [device, setDevice] = useState('');

  return (
    <Screen>
      <ScreenHeader title={strings.shortcuts.title} onBack={onBack} />
      <Text tone="textSecondary">{strings.shortcuts.intro}</Text>

      <Surface padding="md">
        <Stack gap="sm">
          <TextField
            label={strings.shortcuts.deviceLabel}
            placeholder={strings.shortcuts.devicePlaceholder}
            value={device}
            onChangeText={setDevice}
          />
          {create.error ? (
            <Text tone="danger" accessibilityRole="alert">
              {errorMessage(create.error)}
            </Text>
          ) : null}
          <Button
            label={strings.shortcuts.create}
            onPress={() => create.mutate(device)}
            loading={create.isPending}
            disabled={!device.trim()}
            fullWidth
          />
        </Stack>
      </Surface>

      {create.data ? (
        <Surface tone="emphasis" padding="md">
          <Stack gap="xs">
            <Text variant="label" tone="accent">
              {strings.shortcuts.tokenTitle}
            </Text>
            <Text tone="onEmphasis" selectable>
              {create.data}
            </Text>
            <Text variant="label" tone="accent">
              {strings.shortcuts.endpointTitle}
            </Text>
            <Text tone="onEmphasis" selectable>
              {endpoint}
            </Text>
          </Stack>
        </Surface>
      ) : null}

      <Section title={strings.shortcuts.stepsTitle}>
        <Surface padding="md">
          <Stack gap="xs">
            {strings.shortcuts.steps.map((step, index) => (
              <Text key={step}>{`${index + 1}. ${step}`}</Text>
            ))}
          </Stack>
        </Surface>
      </Section>

      <QueryState query={tokens}>
        {(tokens.data ?? []).length > 0 ? (
          <Section title={strings.shortcuts.devices} card>
            {(tokens.data ?? []).map((token) => (
              <ListRow
                key={token.id}
                title={token.name}
                subtitle={
                  token.lastUsedAt
                    ? strings.shortcuts.lastUsed(formatShortDate(token.lastUsedAt))
                    : strings.shortcuts.neverUsed
                }
                trailing={
                  token.revoked ? (
                    <Badge label={strings.shortcuts.revoked} tone="danger" />
                  ) : (
                    <Button
                      label={strings.shortcuts.revoke}
                      variant="ghost"
                      onPress={() => revoke.mutate(token.id)}
                    />
                  )
                }
              />
            ))}
          </Section>
        ) : null}
      </QueryState>
    </Screen>
  );
}
