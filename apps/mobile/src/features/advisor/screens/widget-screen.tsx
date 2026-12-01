import { Screen, ScreenHeader, Section, Stack, Surface, Text } from '@nido/ui';
import { useAppUrls } from '../hooks/use-advisor';
import { strings } from '../strings';
import { widgetScript } from '../widget-script';

/** Widget sin app nativa: Scriptable lee el disponible de hoy y el consejo del día. */
export function WidgetScreen({ onBack }: { readonly onBack: () => void }) {
  const { apiUrl, siteUrl } = useAppUrls();
  return (
    <Screen>
      <ScreenHeader title={strings.widget.title} onBack={onBack} />
      <Text tone="textSecondary">{strings.widget.intro}</Text>
      <Surface padding="md">
        <Stack gap="xs">
          {strings.widget.steps.map((step, index) => (
            <Text key={step}>{`${index + 1}. ${step}`}</Text>
          ))}
        </Stack>
      </Surface>
      <Section title={strings.widget.script}>
        <Surface tone="emphasis" padding="md">
          <Text tone="onEmphasis" variant="caption" selectable>
            {widgetScript(apiUrl, siteUrl)}
          </Text>
        </Surface>
      </Section>
      <Section title={strings.widget.shortcutTitle}>
        <Text tone="textSecondary">{strings.widget.shortcut}</Text>
      </Section>
    </Screen>
  );
}
