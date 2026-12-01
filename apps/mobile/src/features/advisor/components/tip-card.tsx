import type { StoredTip } from '@nido/application';
import { Badge, Chip, Stack, Surface, Text } from '@nido/ui';
import { errorMessage } from '@/shared/data/result-query';
import { useAnswerTip } from '../hooks/use-advisor';
import { feedbackOptions, feedbackThanks, strings } from '../strings';

/** El consejo del día con su acción concreta y las respuestas que entrenan al consejero. */
export function TipCard({
  tip,
  compact = false,
}: {
  readonly tip: StoredTip;
  readonly compact?: boolean;
}) {
  const answer = useAnswerTip();
  const feedback = answer.variables?.feedback ?? tip.feedback;
  return (
    <Surface padding="md" accessibilityLabel={`${strings.tip.label}: ${tip.title}`}>
      <Stack gap="xs">
        <Stack direction="row" gap="xs" align="center" wrap>
          <Badge label={strings.tip.label} tone="success" />
          <Badge label={tip.kind === 'insight' ? strings.tip.insight : strings.tip.lesson} />
        </Stack>
        <Text variant="bodyStrong">{tip.title}</Text>
        {compact ? null : <Text tone="textSecondary">{tip.body}</Text>}
        <Text>{`${strings.tip.doThis} ${tip.action}`}</Text>
        {!compact && tip.source ? (
          <Text variant="caption" tone="textSecondary">
            {strings.tip.source(tip.source)}
          </Text>
        ) : null}
        {feedback ? (
          <Text variant="caption" tone="success">
            {feedbackThanks[feedback]}
          </Text>
        ) : (
          <Stack direction="row" gap="xs" wrap>
            {feedbackOptions.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                onPress={() => answer.mutate({ tip, feedback: option.value })}
              />
            ))}
          </Stack>
        )}
        {answer.error ? (
          <Text tone="danger" accessibilityRole="alert">
            {errorMessage(answer.error)}
          </Text>
        ) : null}
      </Stack>
    </Surface>
  );
}
