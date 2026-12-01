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
import { useForgetTemplate, useLearnedTemplates } from '../hooks/use-capture';
import { useApiUrl, useShortcutActions, useShortcutTokens } from '../hooks/use-shortcuts';
import { SOURCE_GUIDES, type SourceGuide, strings } from '../strings';

function DeviceKey() {
  const { create } = useShortcutActions();
  const [device, setDevice] = useState('');
  return (
    <Section title={strings.sources.keyTitle}>
      <Surface padding="md">
        <Stack gap="sm">
          <Text variant="caption" tone="textSecondary">
            {strings.sources.keyHint}
          </Text>
          <TextField
            label={strings.sources.deviceLabel}
            placeholder={strings.sources.devicePlaceholder}
            value={device}
            onChangeText={setDevice}
          />
          {create.error ? (
            <Text tone="danger" accessibilityRole="alert">
              {errorMessage(create.error)}
            </Text>
          ) : null}
          <Button
            label={strings.sources.create}
            onPress={() => create.mutate(device)}
            loading={create.isPending}
            disabled={!device.trim()}
            fullWidth
          />
          {create.data ? (
            <Surface tone="emphasis" padding="md">
              <Stack gap="xs">
                <Text variant="label" tone="accent">
                  {strings.sources.tokenTitle}
                </Text>
                <Text tone="onEmphasis" selectable>
                  {create.data}
                </Text>
              </Stack>
            </Surface>
          ) : null}
        </Stack>
      </Surface>
    </Section>
  );
}

function GuideCard({ guide, apiUrl }: { readonly guide: SourceGuide; readonly apiUrl: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Surface padding="md">
      <Stack gap="xs">
        <ListRow
          title={guide.title}
          subtitle={guide.summary}
          onPress={() => setOpen((value) => !value)}
        />
        {open ? (
          <Stack gap="xs">
            {guide.steps.map((step, index) => (
              <Text key={step}>{`${index + 1}. ${step}`}</Text>
            ))}
            <Text variant="label">{strings.sources.url}</Text>
            <Text selectable>{`${apiUrl}${guide.path}`}</Text>
            <Text variant="label">{strings.sources.body}</Text>
            <Text selectable>{guide.body}</Text>
            <Text variant="caption" tone="textSecondary">
              {strings.sources.header}
            </Text>
          </Stack>
        ) : null}
      </Stack>
    </Surface>
  );
}

function Devices() {
  const tokens = useShortcutTokens();
  const { revoke } = useShortcutActions();
  return (
    <QueryState query={tokens}>
      {(tokens.data ?? []).length > 0 ? (
        <Section title={strings.sources.devices} card>
          {(tokens.data ?? []).map((token) => (
            <ListRow
              key={token.id}
              title={token.name}
              subtitle={
                token.lastUsedAt
                  ? strings.sources.lastUsed(formatShortDate(token.lastUsedAt))
                  : strings.sources.neverUsed
              }
              trailing={
                token.revoked ? (
                  <Badge label={strings.sources.revoked} tone="danger" />
                ) : (
                  <Button
                    label={strings.sources.revoke}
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
  );
}

function LearnedFormats() {
  const templates = useLearnedTemplates();
  const forget = useForgetTemplate();
  return (
    <Section title={strings.sources.learned} card>
      <QueryState query={templates}>
        {(templates.data ?? []).length === 0 ? (
          <Text tone="textSecondary">{strings.sources.learnedEmpty}</Text>
        ) : (
          (templates.data ?? []).map((template) => (
            <ListRow
              key={template.id}
              title={template.source ?? template.channel}
              subtitle={template.example}
              trailing={
                <Button
                  label={strings.sources.forget}
                  variant="ghost"
                  onPress={() => forget.mutate(template.id)}
                />
              }
            />
          ))
        )}
      </QueryState>
    </Section>
  );
}

/** Conectar bancos con Atajos: una clave por iPhone y una guía por fuente. */
export function SourcesScreen({ onBack }: { readonly onBack: () => void }) {
  const apiUrl = useApiUrl();
  return (
    <Screen>
      <ScreenHeader title={strings.sources.title} onBack={onBack} />
      <Text tone="textSecondary">{strings.sources.intro}</Text>
      <DeviceKey />
      <Stack gap="sm">
        {SOURCE_GUIDES.map((guide) => (
          <GuideCard key={guide.id} guide={guide} apiUrl={apiUrl} />
        ))}
      </Stack>
      <Devices />
      <LearnedFormats />
    </Screen>
  );
}
