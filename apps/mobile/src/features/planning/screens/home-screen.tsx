import {
  Avatar,
  Button,
  EmptyState,
  formatCurrency,
  IconButton,
  MoneyText,
  ProgressBar,
  Screen,
  Section,
  Stack,
  Surface,
  Text,
} from '@nido/ui';
import { TipCard, useTodayTip } from '@/features/advisor';
import { useCurrentUser } from '@/features/auth';
import { useAlerts } from '@/features/control';
import { QueryState } from '@/shared/components/query-state';
import { GoalCard } from '../components/goal-card';
import { useHomeSummary } from '../hooks/use-planning';
import { strings } from '../strings';

export interface HomeNavigation {
  readonly onOpenInbox: () => void;
  readonly onOpenGoal: (id: string) => void;
  readonly onOpenGoals: () => void;
  readonly onOpenIncomes: () => void;
  readonly onOpenBudget: () => void;
  readonly onOpenAlerts: () => void;
  readonly onOpenAdvisor: () => void;
}

const firstName = (name: string) => name.split(' ')[0] ?? name;

export function HomeScreen(navigation: HomeNavigation) {
  const user = useCurrentUser();
  const summary = useHomeSummary();
  const alerts = useAlerts();
  const tip = useTodayTip();
  const unreadAlerts = (alerts.data ?? []).filter((alert) => !alert.read).length;
  const data = summary.data;

  return (
    <Screen>
      <Stack direction="row" align="center" justify="space-between">
        <Stack direction="row" align="center" gap="sm">
          {user ? (
            <Avatar
              name={user.displayName}
              {...(user.avatarUrl ? { imageUrl: user.avatarUrl } : {})}
            />
          ) : null}
          <Text variant="heading" accessibilityRole="header">
            {strings.home.greeting(firstName(user?.displayName ?? ''))}
          </Text>
        </Stack>
        <IconButton icon="bell" accessibilityLabel="Bandeja" onPress={navigation.onOpenInbox} />
      </Stack>

      {unreadAlerts > 0 ? (
        <Button
          label={strings.home.newAlerts(unreadAlerts)}
          icon="bell"
          variant="secondary"
          onPress={navigation.onOpenAlerts}
          fullWidth
        />
      ) : null}

      {tip.data ? <TipCard tip={tip.data} compact /> : null}
      {tip.data ? (
        <Button
          label={strings.home.openAdvisor}
          variant="ghost"
          onPress={navigation.onOpenAdvisor}
        />
      ) : null}

      <QueryState query={summary}>
        {data ? (
          <Stack gap="md">
            {data.periodIncome.isZero() ? (
              <EmptyState
                icon="income"
                title={strings.home.noIncomeTitle}
                body={strings.home.noIncomeBody}
                actionLabel={strings.home.noIncomeAction}
                onAction={navigation.onOpenIncomes}
              />
            ) : (
              <Surface
                tone="emphasis"
                radius="xxl"
                padding="lg"
                accessibilityLabel={strings.home.available}
              >
                <Stack gap="sm">
                  <Text tone="onEmphasis">{strings.home.available}</Text>
                  <Stack direction="row" align="flex-end" gap="xs">
                    <MoneyText cents={data.available.cents} variant="hero" tone="onEmphasis" />
                    <Text tone="onEmphasis">
                      {strings.home.of(formatCurrency(data.periodIncome.cents))}
                    </Text>
                  </Stack>
                  <ProgressBar
                    value={
                      data.periodIncome.isZero() ? 0 : data.spent.cents / data.periodIncome.cents
                    }
                    accessibilityLabel={strings.home.spent(formatCurrency(data.spent.cents))}
                  />
                  <Stack direction="row" justify="space-between">
                    <Text variant="caption" tone="onEmphasis">
                      {strings.home.daysLeft(data.daysLeft)}
                    </Text>
                    <Text variant="caption" tone="onEmphasis">
                      {strings.home.daily(formatCurrency(data.dailyAllowance.cents))}
                    </Text>
                  </Stack>
                </Stack>
              </Surface>
            )}

            {data.pendingCount > 0 ? (
              <Button
                label={strings.home.inbox(data.pendingCount)}
                icon="inbox"
                variant="secondary"
                onPress={navigation.onOpenInbox}
                fullWidth
              />
            ) : null}

            <Section
              title={strings.home.goals}
              actionLabel={strings.home.seeAll}
              onAction={navigation.onOpenGoals}
            >
              <Stack gap="sm">
                {data.goals.map((item) => (
                  <GoalCard
                    key={item.goal.id}
                    item={item}
                    onPress={() => navigation.onOpenGoal(item.goal.id)}
                  />
                ))}
              </Stack>
            </Section>
          </Stack>
        ) : null}
      </QueryState>
    </Screen>
  );
}
