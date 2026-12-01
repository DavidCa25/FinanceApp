import type { AccountOverview } from '@nido/application';
import { Button, EmptyState, formatCurrency, Screen, ScreenHeader, Stack, Text } from '@nido/ui';
import { QueryState } from '@/shared/components/query-state';
import { AccountCard } from '../components/account-card';
import { useAccountsOverview } from '../hooks/use-accounts';
import { strings } from '../strings';

const describeUsage = ({ account, spentThisCycle }: AccountOverview): string =>
  account.creditLimit && account.statementDay
    ? strings.list.usage(
        formatCurrency(spentThisCycle.cents),
        formatCurrency(account.creditLimit.cents),
        account.statementDay,
      )
    : strings.list.spent(formatCurrency(spentThisCycle.cents));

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
          <Stack gap="lg">
            {items.map((overview) => (
              <Stack key={overview.account.id} gap="xs">
                <AccountCard overview={overview} onPress={() => onEdit(overview.account.id)} />
                <Text variant="caption" tone={overview.highUsage ? 'danger' : 'textSecondary'}>
                  {describeUsage(overview)}
                </Text>
              </Stack>
            ))}
          </Stack>
        )}
      </QueryState>
    </Screen>
  );
}
