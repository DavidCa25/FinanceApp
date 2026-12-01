import { Button, Disclosure, ListRow, Stack, Surface, Text } from '@nido/ui';
import { type ReactNode, useEffect, useState } from 'react';
import { canCopy, copyText } from '@/shared/platform/clipboard';
import {
  AUTHORIZATION_HEADER,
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

function StageSteps({ stage }: { readonly stage: GuideStage }) {
  return (
    <Stack gap="xs">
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
      {fields.map((field) => (
        <ListRow key={field.key} title={field.key} subtitle={field.value} />
      ))}
    </Stack>
  );
}

function CopyableText({
  intro,
  text,
  copyLabel,
}: {
  readonly intro?: string;
  readonly text: string;
  readonly copyLabel: string;
}) {
  return (
    <Stack gap="xs">
      {intro ? (
        <Text variant="caption" tone="textSecondary">
          {intro}
        </Text>
      ) : null}
      <Surface tone="raised" padding="sm">
        <Text variant="caption" selectable>
          {text}
        </Text>
      </Surface>
      <CopyButton label={copyLabel} text={text} />
    </Stack>
  );
}

function Troubles({ troubles }: { readonly troubles: readonly GuideTrouble[] }) {
  return (
    <Stack gap="sm">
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

interface GuideSection {
  readonly id: string;
  readonly title: string;
  readonly content: ReactNode;
}

/** Las partes de una guía, cada una plegable: pasos, texto para Apple Intelligence, campos… */
const sectionsOf = (guide: SourceGuide, url: string): GuideSection[] => [
  ...(guide.aiPrompt
    ? [
        {
          id: 'ai',
          title: strings.guide.aiTitle,
          content: (
            <CopyableText
              intro={strings.guide.aiBody}
              text={guide.aiPrompt(url)}
              copyLabel={strings.guide.copyPrompt}
            />
          ),
        },
      ]
    : []),
  ...guide.stages.map((stage, index) => ({
    id: `stage-${index}`,
    title: strings.guide.step(index + 1, stage.title),
    content: <StageSteps stage={stage} />,
  })),
  ...(guide.script
    ? [
        {
          id: 'script',
          title: strings.guide.scriptTitle,
          content: <CopyableText text={guide.script(url)} copyLabel={strings.guide.copyScript} />,
        },
      ]
    : []),
  ...(guide.fields.length > 0
    ? [
        {
          id: 'fields',
          title: strings.guide.fields,
          content: <FieldsTable fields={guide.fields} />,
        },
      ]
    : []),
  ...(guide.troubles.length > 0
    ? [
        {
          id: 'troubles',
          title: strings.guide.troubles,
          content: <Troubles troubles={guide.troubles} />,
        },
      ]
    : []),
];

/**
 * Una fuente de captura. Plegada muestra solo el título; abierta, la URL y cada parte de la
 * guía como sección plegable, con una sola abierta a la vez para que la pantalla no crezca.
 */
export function SourceGuideCard({
  guide,
  apiUrl,
}: {
  readonly guide: SourceGuide;
  readonly apiUrl: string;
}) {
  const [open, setOpen] = useState(false);
  const [openSection, setOpenSection] = useState<string | null>(null);
  const url = `${apiUrl}${guide.path}`;
  const toggle = (id: string) => setOpenSection((current) => (current === id ? null : id));
  return (
    <Surface padding="md">
      <Stack gap="sm">
        <ListRow
          title={guide.title}
          subtitle={guide.summary}
          onPress={() => setOpen((value) => !value)}
        />
        {open ? (
          <Stack gap="xs">
            <Text variant="label" tone="textSecondary">
              {strings.sources.url}
            </Text>
            <Text variant="caption" selectable>
              {url}
            </Text>
            <CopyButton label={strings.guide.copyUrl} text={url} />
            <Text variant="caption" tone="textSecondary">
              {strings.guide.header(AUTHORIZATION_HEADER.key, AUTHORIZATION_HEADER.value)}
            </Text>
            {sectionsOf(guide, url).map((section) => (
              <Disclosure
                key={section.id}
                title={section.title}
                expanded={openSection === section.id}
                onToggle={() => toggle(section.id)}
              >
                {section.content}
              </Disclosure>
            ))}
          </Stack>
        ) : null}
      </Stack>
    </Surface>
  );
}
