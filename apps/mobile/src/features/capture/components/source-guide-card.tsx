import { Button, ListRow, Stack, Surface, Text } from '@nido/ui';
import { useEffect, useState } from 'react';
import { canCopy, copyText } from '@/shared/platform/clipboard';
import {
  AUTHORIZATION_HEADER,
  COMMON_TROUBLES,
  type GuideField,
  type GuideStage,
  type GuideTrouble,
  type SourceGuide,
} from '../shortcut-guides';
import { strings } from '../strings';

/** Tiempo que se muestra «¡Copiado!» antes de volver al texto del botón. */
const COPIED_FEEDBACK_MS = 2000;

/** Botón que copia un texto y confirma con «¡Copiado!»; sin portapapeles no se muestra. */
function CopyButton({ label, text }: { readonly label: string; readonly text: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [copied]);
  if (!canCopy()) return null;
  return (
    <Button
      label={copied ? strings.guide.copied : label}
      variant="secondary"
      onPress={() => void copyText(text).then(setCopied)}
    />
  );
}

function StageBlock({ stage, number }: { readonly stage: GuideStage; readonly number: number }) {
  return (
    <Stack gap="xs">
      <Text variant="bodyStrong">{strings.guide.step(number, stage.title)}</Text>
      {stage.steps.map((step) => (
        <Text key={step}>{`• ${step}`}</Text>
      ))}
      {stage.check ? (
        <Surface tone="success" padding="sm">
          <Text tone="success">{strings.guide.check(stage.check)}</Text>
        </Surface>
      ) : null}
    </Stack>
  );
}

function FieldsTable({ fields }: { readonly fields: readonly GuideField[] }) {
  return (
    <Stack gap="xxs">
      <Text variant="label" tone="textSecondary">
        {strings.guide.fields}
      </Text>
      {fields.map((field) => (
        <ListRow key={field.key} title={field.key} subtitle={field.value} />
      ))}
    </Stack>
  );
}

function AiPrompt({ prompt }: { readonly prompt: string }) {
  return (
    <Surface tone="raised" padding="md">
      <Stack gap="xs">
        <Text variant="bodyStrong">{strings.guide.aiTitle}</Text>
        <Text variant="caption" tone="textSecondary">
          {strings.guide.aiBody}
        </Text>
        <Text selectable>{prompt}</Text>
        <CopyButton label={strings.guide.copyPrompt} text={prompt} />
      </Stack>
    </Surface>
  );
}

function Troubles({ troubles }: { readonly troubles: readonly GuideTrouble[] }) {
  return (
    <Stack gap="xs">
      <Text variant="bodyStrong">{strings.guide.troubles}</Text>
      {troubles.map((trouble) => (
        <Stack key={trouble.problem} gap="xxs">
          <Text variant="bodyStrong" tone="textSecondary">
            {trouble.problem}
          </Text>
          <Text>{trouble.fix}</Text>
        </Stack>
      ))}
    </Stack>
  );
}

/** Una fuente de captura: guía por pasos, URL, campos, texto para Apple Intelligence y tropiezos. */
export function SourceGuideCard({
  guide,
  apiUrl,
}: {
  readonly guide: SourceGuide;
  readonly apiUrl: string;
}) {
  const [open, setOpen] = useState(false);
  const url = `${apiUrl}${guide.path}`;
  return (
    <Surface padding="md">
      <Stack gap="sm">
        <ListRow
          title={guide.title}
          subtitle={guide.summary}
          onPress={() => setOpen((value) => !value)}
        />
        {open ? (
          <Stack gap="md">
            <Stack gap="xs">
              <Text variant="label" tone="textSecondary">
                {strings.sources.url}
              </Text>
              <Text selectable>{url}</Text>
              <CopyButton label={strings.guide.copyUrl} text={url} />
              <Text variant="caption" tone="textSecondary">
                {strings.guide.header(AUTHORIZATION_HEADER.key, AUTHORIZATION_HEADER.value)}
              </Text>
            </Stack>
            {guide.aiPrompt ? <AiPrompt prompt={guide.aiPrompt(url)} /> : null}
            {guide.stages.map((stage, index) => (
              <StageBlock key={stage.title} stage={stage} number={index + 1} />
            ))}
            <FieldsTable fields={guide.fields} />
            <Troubles troubles={[...(guide.troubles ?? []), ...COMMON_TROUBLES]} />
          </Stack>
        ) : null}
      </Stack>
    </Surface>
  );
}
