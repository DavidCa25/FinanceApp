import type { AccountOverview } from '@nido/application';
import {
  Button,
  EmptyState,
  formatCurrency,
  ListRow,
  ProgressBar,
  Screen,
  ScreenHeader,
  Section,
  Stack,
  Text,
} from '@nido/ui';
import { QueryState } from '@/shared/components/query-state';
import { useAccountsOverview } from '../hooks/use-accounts';
import { strings } from '../strings';

const PERCENT = 100;

const describeUsage = ({ account, spentThisCycle }: AccountOverview): string =>
  account.creditLimit && account.statementDay
    ? strings.list.usage(
        formatCurrency(spentThisCycle.cents),
        formatCurrency(account.creditLimit.cents),
        account.statementDay,
      )
    : strings.list.spent(formatCurrency(spentThisCycle.cents));

function AccountCard({
  overview,
  onPress,
}: {
  readonly overview: AccountOverview;
  readonly onPress: () => void;
}) {
  const { account, usagePercent, highUsage } = overview;
  return (
    <Stack gap="xxs">
      <ListRow
        title={account.name}
        subtitle={describeUsage(overview)}
        subtitleTone={highUsage ? 'danger' : 'textSecondary'}
        trailing={
          usagePercent !== null ? (
            <Text
              variant="bodyStrong"
              tone={highUsage ? 'danger' : 'textPrimary'}
            >{`${usagePercent}%`}</Text>
          ) : null
        }
        onPress={onPress}
      />
      {usagePercent !== null ? (
        <ProgressBar
          value={usagePercent / PERCENT}
          tone={highUsage ? 'danger' : 'inverse'}
          height={6}
          accessibilityLabel={strings.list.highUsage(usagePercent)}
        />
      ) : null}
    </Stack>
  );
}

export function AccountsScreen({
  onBack,
  onAdd,
  onEdit,
}: {
  readonly onBack: () => void;
  readonly onAdd: () => void;
  readonly onEdit: (id: string) => void;
}) {
  const accounts = useAccountsOverview();
  const items = accounts.data ?? [];
  return (
    <Screen>
      <ScreenHeader
        title={strings.list.title}
        onBack={onBack}
        trailing={<Button label={strings.list.add} icon="plus" variant="inverse" onPress={onAdd} />}
      />
      <QueryState query={accounts}>
        {items.length === 0 ? (
          <EmptyState
            icon="card"
            title={strings.list.emptyTitle}
            body={strings.list.emptyBody}
            actionLabel={strings.list.add}
            onAction={onAdd}
          />
        ) : (
          <Section title={strings.list.title} card>
            <Stack gap="sm" padding="xs">
              {items.map((overview) => (
                <AccountCard
                  key={overview.account.id}
                  overview={overview}
                  onPress={() => onEdit(overview.account.id)}
                />
              ))}
            </Stack>
          </Section>
        )}
      </QueryState>
    </Screen>
  );
}
