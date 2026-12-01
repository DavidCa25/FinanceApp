import { Button, Screen, ScreenHeader, Section, Stack, Surface, Text } from '@nido/ui';
import { Linking } from 'react-native';
import { errorMessage } from '@/shared/data/result-query';
import { useCalendarLink } from '../hooks/use-control';
import { strings } from '../strings';

/** Calendario suscrito para iCloud: quincenas, pagos de tarjeta, metas y cumpleaños. */
export function CalendarScreen({ onBack }: { readonly onBack: () => void }) {
  const link = useCalendarLink();
  return (
    <Screen>
      <ScreenHeader title={strings.calendar.title} onBack={onBack} />
      <Text tone="textSecondary">{strings.calendar.intro}</Text>
      <Text variant="caption" tone="textSecondary">
        {strings.calendar.warning}
      </Text>
      <Button
        label={link.data ? strings.calendar.recreate : strings.calendar.create}
        variant={link.data ? 'secondary' : 'primary'}
        onPress={() => link.mutate()}
        loading={link.isPending}
        fullWidth
      />
      {link.error ? (
        <Text tone="danger" accessibilityRole="alert">
          {errorMessage(link.error)}
        </Text>
      ) : null}
      {link.data ? (
        <Stack gap="sm">
          <Surface tone="emphasis" padding="md">
            <Text tone="onEmphasis" selectable>
              {link.data.webcalUrl}
            </Text>
          </Surface>
          <Button
            label={strings.calendar.open}
            onPress={() => Linking.openURL(link.data.webcalUrl)}
            fullWidth
          />
          <Section title={strings.calendar.stepsTitle}>
            <Surface padding="md">
              <Stack gap="xs">
                {strings.calendar.steps.map((step, index) => (
                  <Text key={step}>{`${index + 1}. ${step}`}</Text>
                ))}
              </Stack>
            </Surface>
          </Section>
        </Stack>
      ) : null}
    </Screen>
  );
}
