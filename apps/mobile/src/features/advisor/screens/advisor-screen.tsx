import {
  Button,
  EmptyState,
  formatCurrency,
  ListRow,
  Screen,
  ScreenHeader,
  Section,
  Stack,
  Surface,
  Text,
} from '@nido/ui';
import { QueryState } from '@/shared/components/query-state';
import { TipCard } from '../components/tip-card';
import { useAdvisorOverview, useTodayTip } from '../hooks/use-advisor';
import { strings } from '../strings';

export interface AdvisorNavigation {
  readonly onBack: () => void;
  readonly onOpenLibrary: () => void;
  readonly onOpenWidget: () => void;
}

/** Consejero: consejo del día, salud financiera y hallazgos sobre sus números. */
export function AdvisorScreen({ onBack, onOpenLibrary, onOpenWidget }: AdvisorNavigation) {
  const tip = useTodayTip();
  const overview = useAdvisorOverview();
  const profile = overview.data?.profile;
  const freedom = profile?.freedom;

  return (
    <Screen>
      <ScreenHeader title={strings.advisor.title} onBack={onBack} />
      <Text tone="textSecondary">{strings.advisor.intro}</Text>
      {tip.data ? <TipCard tip={tip.data} /> : null}

      <QueryState query={overview}>
        <Section title={strings.advisor.health} card>
          <ListRow
            title={strings.advisor.savingsRate}
            subtitle={
              profile?.savingsRatePercent === null
                ? strings.advisor.notEnoughData
                : `${profile?.savingsRatePercent ?? 0} %`
            }
          />
          <ListRow
            title={strings.advisor.emergency}
            subtitle={
              profile?.emergencyMonths === null || profile?.emergencyMonths === undefined
                ? strings.advisor.noBalances
                : strings.advisor.emergencyMonths(profile.emergencyMonths)
            }
          />
        </Section>

        <Surface
          tone="emphasis"
          radius="xxl"
          padding="lg"
          accessibilityLabel={strings.advisor.freedom}
        >
          <Stack gap="xs">
            <Text tone="onEmphasis" variant="bodyStrong">
              {strings.advisor.freedom}
            </Text>
            {freedom ? (
              <>
                <Text tone="onEmphasis">
                  {strings.advisor.freedomTarget(formatCurrency(freedom.target.cents))}
                </Text>
                {freedom.years !== null ? (
                  <Text tone="onEmphasis">{strings.advisor.freedomYears(freedom.years)}</Text>
                ) : null}
                {freedom.yearsWithMoreSavings !== null ? (
                  <Text tone="accent">
                    {strings.advisor.freedomFaster(freedom.yearsWithMoreSavings)}
                  </Text>
                ) : null}
              </>
            ) : (
              <Text tone="onEmphasis">{strings.advisor.freedomUnknown}</Text>
            )}
          </Stack>
        </Surface>

        <Section title={strings.advisor.findings}>
          {(overview.data?.insights ?? []).length === 0 ? (
            <EmptyState icon="check" title={strings.advisor.noFindings} />
          ) : (
            <Stack gap="sm">
              {(overview.data?.insights ?? []).map((insight) => (
                <Surface key={insight.id} padding="md" accessibilityLabel={insight.title}>
                  <Stack gap="xxs">
                    <Text variant="bodyStrong">{insight.title}</Text>
                    <Text tone="textSecondary">{insight.body}</Text>
                    <Text>{insight.action}</Text>
                  </Stack>
                </Surface>
              ))}
            </Stack>
          )}
        </Section>
      </QueryState>

      <Button
        label={strings.advisor.library}
        variant="secondary"
        onPress={onOpenLibrary}
        fullWidth
      />
      <Button label={strings.advisor.widget} variant="ghost" onPress={onOpenWidget} fullWidth />
    </Screen>
  );
}
