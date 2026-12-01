import { LESSON_TOPICS, LESSONS, TOPIC_LABEL } from '@nido/domain';
import { Screen, ScreenHeader, Section, Stack, Surface, Text } from '@nido/ui';
import { strings } from '../strings';

/** Biblioteca: las ideas de los libros que usa el consejero, por tema. */
export function LibraryScreen({ onBack }: { readonly onBack: () => void }) {
  return (
    <Screen>
      <ScreenHeader title={strings.library.title} onBack={onBack} />
      <Text tone="textSecondary">{strings.library.intro}</Text>
      {LESSON_TOPICS.map((topic) => (
        <Section key={topic} title={TOPIC_LABEL[topic]}>
          <Stack gap="sm">
            {LESSONS.filter((lesson) => lesson.topic === topic).map((lesson) => (
              <Surface key={lesson.id} padding="md" accessibilityLabel={lesson.title}>
                <Stack gap="xxs">
                  <Text variant="bodyStrong">{lesson.title}</Text>
                  <Text>{lesson.idea}</Text>
                  <Text tone="textSecondary">{`${strings.library.why} ${lesson.why}`}</Text>
                  <Text>{`${strings.library.action} ${lesson.action}`}</Text>
                  <Text variant="caption" tone="textSecondary">
                    {lesson.source}
                  </Text>
                </Stack>
              </Surface>
            ))}
          </Stack>
        </Section>
      ))}
    </Screen>
  );
}
